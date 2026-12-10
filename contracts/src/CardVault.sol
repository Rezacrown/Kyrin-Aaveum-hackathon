// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {IERC20Permit} from "@openzeppelin/contracts/token/ERC20/extensions/IERC20Permit.sol";
import {SafeERC20} from "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import {EIP712} from "@openzeppelin/contracts/utils/cryptography/EIP712.sol";
import {ReentrancyGuard} from "@openzeppelin/contracts/utils/ReentrancyGuard.sol";
import {Ownable} from "@openzeppelin/contracts/access/Ownable.sol";
import {Ownable2Step} from "@openzeppelin/contracts/access/Ownable2Step.sol";
import {IEIP3009} from "./interfaces/IEIP3009.sol";
import {IMerchantRegistry} from "./interfaces/IMerchantRegistry.sol";
import {ISettlementRouter} from "./interfaces/ISettlementRouter.sol";
import {ISignatureVerifier} from "./interfaces/ISignatureVerifier.sol";

/// @title CardVault
/// @notice Non-custodial multi-token Treasury and rule-based VirtualCard settlement engine for humans and AI agents.
/// @custom:security-contact security@kyrin.pay
contract CardVault is EIP712, ReentrancyGuard, Ownable2Step {
    using SafeERC20 for IERC20;

    /*//////////////////////////////////////////////////////////////
                            TYPE DECLARATIONS
    //////////////////////////////////////////////////////////////*/

    enum CardType {
        HUMAN,
        AGENT
    }

    struct VirtualCard {
        address owner;
        address signer;
        CardType cardType;
        bool allowlistEnabled;
        bool frozen;
        bool revoked;
        uint64 lastSpendDay;
        address token;
        uint64 expiresAt; // 0 = no expiry
        uint256 maxPerTx; // 0 = unlimited up to daily/total
        uint256 dailyLimit; // rolling 24h window (block.timestamp / 1 days)
        uint256 totalLimit; // lifetime cap (0 = unlimited up to treasury)
        uint256 spentToday;
        uint256 totalSpent;
        uint256 spendNonce;
    }

    struct IssueCardParams {
        address signer;
        address token;
        CardType cardType;
        uint256 maxPerTx;
        uint256 dailyLimit;
        uint256 totalLimit;
        uint64 expiresAt;
        bool allowlistEnabled;
        bytes32[] initialAllowlist;
    }

    struct ChargeQuote {
        bytes32 chargeId;
        bytes32 merchantHandleHash;
        address token;
        address payoutAddress;
        uint256 amount; // net merchant subtotal
        uint64 expiresAt;
    }

    struct CardSpendIntent {
        bytes32 cardId;
        bytes32 chargeId;
        uint256 amount;
        uint256 maxFee;
        uint64 deadline;
        uint256 nonce;
    }

    struct SettlementReceipt {
        bytes32 cardId;
        bytes32 merchantHandleHash;
        address owner;
        uint64 settledAt;
        address token;
        uint256 amount;
        uint256 fee;
    }

    /*//////////////////////////////////////////////////////////////
                            STATE VARIABLES
    //////////////////////////////////////////////////////////////*/

    uint16 public constant MAX_FEE_BPS = 500;

    bytes32 public constant ISSUE_CARD_TYPEHASH = keccak256(
        "IssueCard(address owner,address signer,address token,uint8 cardType,uint256 maxPerTx,uint256 dailyLimit,uint256 totalLimit,uint64 expiresAt,bool allowlistEnabled,bytes32[] initialAllowlist,uint256 nonce,uint256 deadline)"
    );
    bytes32 public constant SET_CARD_FROZEN_TYPEHASH =
        keccak256("SetCardFrozen(address owner,bytes32 cardId,bool frozen,uint256 nonce,uint256 deadline)");
    bytes32 public constant REVOKE_CARD_TYPEHASH =
        keccak256("RevokeCard(address owner,bytes32 cardId,uint256 nonce,uint256 deadline)");
    bytes32 public constant SET_CARD_MERCHANT_ALLOWLIST_TYPEHASH = keccak256(
        "SetCardMerchantAllowlist(address owner,bytes32 cardId,bytes32[] handles,bool allowed,uint256 nonce,uint256 deadline)"
    );
    bytes32 public constant WITHDRAW_TREASURY_TYPEHASH = keccak256(
        "WithdrawTreasury(address owner,address token,address to,uint256 amount,uint256 nonce,uint256 deadline)"
    );
    bytes32 public constant CHARGE_QUOTE_TYPEHASH = keccak256(
        "ChargeQuote(bytes32 chargeId,bytes32 merchantHandleHash,address token,address payoutAddress,uint256 amount,uint64 expiresAt)"
    );
    bytes32 public constant CARD_SPEND_INTENT_TYPEHASH = keccak256(
        "CardSpendIntent(bytes32 cardId,bytes32 chargeId,uint256 amount,uint256 maxFee,uint64 deadline,uint256 nonce)"
    );

    IMerchantRegistry public immutable merchantRegistry;

    ISignatureVerifier public signatureVerifier;
    ISettlementRouter public settlementRouter;
    address public feeRecipient;
    uint16 public feeBps;

    mapping(address token => bool supported) public supportedTokens;
    mapping(address owner => mapping(address token => uint256 balance)) public treasuryBalance;
    mapping(address owner => uint256 nonce) public nonces;
    mapping(address owner => uint256 seq) public cardSeq;
    mapping(bytes32 cardId => VirtualCard card) private _cards;
    mapping(bytes32 cardId => mapping(bytes32 handleHash => bool allowed)) public cardMerchantAllowed;
    mapping(bytes32 chargeId => SettlementReceipt receipt) public settledCharges;

    /*//////////////////////////////////////////////////////////////
                                 EVENTS
    //////////////////////////////////////////////////////////////*/

    event TreasuryDeposited(address indexed owner, address indexed token, uint256 amount, address indexed depositor);
    event TreasuryWithdrawn(address indexed owner, address indexed token, address indexed to, uint256 amount);
    event CardIssued(
        bytes32 indexed cardId,
        address indexed owner,
        address indexed signer,
        address token,
        CardType cardType,
        uint256 maxPerTx,
        uint256 dailyLimit,
        uint256 totalLimit,
        uint64 expiresAt,
        bool allowlistEnabled,
        bytes32[] initialAllowlist,
        uint64 createdAt
    );
    event CardFreezeUpdated(bytes32 indexed cardId, address indexed owner, bool frozen);
    event CardPermanentlyRevoked(bytes32 indexed cardId, address indexed owner);
    event CardMerchantAllowlistUpdated(bytes32 indexed cardId, bytes32[] handles, bool allowed);
    event ChargeSettled(
        bytes32 indexed chargeId,
        bytes32 indexed cardId,
        CardType cardType,
        address indexed owner,
        bytes32 merchantHandleHash,
        address payoutAddress,
        address token,
        uint256 amount,
        uint256 fee
    );
    event SupportedTokenUpdated(address indexed token, bool supported);
    event FeeConfigUpdated(uint16 feeBps, address indexed feeRecipient);
    event SignatureVerifierUpdated(address indexed newVerifier);
    event SettlementRouterUpdated(address indexed newRouter);

    /*//////////////////////////////////////////////////////////////
                                 ERRORS
    //////////////////////////////////////////////////////////////*/

    error ZeroAddress();
    error InvalidAmount();
    error InvalidFeeBps();
    error InvalidLimitHierarchy();
    error Unauthorized();
    error SignatureExpired();
    error InvalidSignature();
    error QuoteExpired();
    error IntentExpired();
    error ChargeAlreadySettled(bytes32 chargeId);
    error UnsupportedToken(address token);
    error TokenMismatch(address cardToken, address quoteToken);
    error CardNotFound(bytes32 cardId);
    error CardRevoked(bytes32 cardId);
    error CardFrozen(bytes32 cardId);
    error CardExpired(bytes32 cardId, uint64 expiresAt);
    error InvalidNonce(uint256 expected, uint256 provided);
    error MerchantNotAllowed(bytes32 cardId, bytes32 merchantHandleHash);
    error MerchantNotVerified(bytes32 merchantHandleHash);
    error InvalidMerchantSignature();
    error InvalidCardSignature();
    error FeeExceedsMax(uint256 computedFee, uint256 maxFee);
    error MaxPerTxExceeded(uint256 attempted, uint256 maxPerTx);
    error DailyLimitExceeded(uint256 attempted, uint256 remainingToday);
    error TotalLimitExceeded(uint256 attempted, uint256 remainingTotal);
    error InsufficientTreasuryBalance(uint256 required, uint256 available);
    error SettlementRouterNotConfigured();
    error InsufficientRoutedOutput(uint256 received, uint256 minExpected);

    /*//////////////////////////////////////////////////////////////
                              CONSTRUCTOR
    //////////////////////////////////////////////////////////////*/

    constructor(
        address initialToken,
        address feeRecipient_,
        address merchantRegistry_,
        address signatureVerifier_,
        address settlementRouter_,
        address initialOwner
    ) EIP712("KyrinCardVault", "1") Ownable(initialOwner) {
        if (
            initialToken == address(0) || feeRecipient_ == address(0) || merchantRegistry_ == address(0)
                || signatureVerifier_ == address(0) || initialOwner == address(0)
        ) {
            revert ZeroAddress();
        }
        supportedTokens[initialToken] = true;
        feeRecipient = feeRecipient_;
        feeBps = 50;
        merchantRegistry = IMerchantRegistry(merchantRegistry_);
        signatureVerifier = ISignatureVerifier(signatureVerifier_);
        settlementRouter = ISettlementRouter(settlementRouter_);

        emit SupportedTokenUpdated(initialToken, true);
        emit FeeConfigUpdated(50, feeRecipient_);
    }

    /*//////////////////////////////////////////////////////////////
                       USER-FACING STATE-CHANGING
    //////////////////////////////////////////////////////////////*/

    /// @notice Deposits `amount` of a supported token via standard ERC-20 `approve` + `transferFrom`.
    function deposit(address token, uint256 amount) external nonReentrant {
        if (token == address(0)) revert ZeroAddress();
        if (!supportedTokens[token]) revert UnsupportedToken(token);
        if (amount == 0) revert InvalidAmount();

        uint256 balanceBefore = IERC20(token).balanceOf(address(this));
        IERC20(token).safeTransferFrom(msg.sender, address(this), amount);
        uint256 received = IERC20(token).balanceOf(address(this)) - balanceBefore;
        if (received == 0) revert InvalidAmount();

        treasuryBalance[msg.sender][token] += received;
        emit TreasuryDeposited(msg.sender, token, received, msg.sender);
    }

    /// @notice Deposits `amount` of an EIP-3009 token (e.g. tUSD8 / USDC) gaslessly via `receiveWithAuthorization`.
    function depositWithAuthorization(
        address token,
        address owner,
        uint256 amount,
        uint256 validAfter,
        uint256 validBefore,
        bytes32 salt,
        uint8 v,
        bytes32 r,
        bytes32 s
    ) external nonReentrant {
        if (token == address(0) || owner == address(0)) revert ZeroAddress();
        if (!supportedTokens[token]) revert UnsupportedToken(token);
        if (amount == 0) revert InvalidAmount();

        bytes32 authNonce = depositAuthorizationNonce(owner, token, amount, salt);
        uint256 balanceBefore = IERC20(token).balanceOf(address(this));
        IEIP3009(token).receiveWithAuthorization(owner, address(this), amount, validAfter, validBefore, authNonce, v, r, s);
        uint256 received = IERC20(token).balanceOf(address(this)) - balanceBefore;
        if (received == 0) revert InvalidAmount();

        treasuryBalance[owner][token] += received;
        emit TreasuryDeposited(owner, token, received, msg.sender);
    }

    /// @notice Deposits `amount` of an EIP-2612 permit-enabled token gaslessly.
    function depositWithPermit(
        address token,
        address owner,
        uint256 amount,
        uint256 deadline,
        uint8 v,
        bytes32 r,
        bytes32 s
    ) external nonReentrant {
        if (token == address(0) || owner == address(0)) revert ZeroAddress();
        if (!supportedTokens[token]) revert UnsupportedToken(token);
        if (amount == 0) revert InvalidAmount();

        try IERC20Permit(token).permit(owner, address(this), amount, deadline, v, r, s) {} catch {}

        uint256 balanceBefore = IERC20(token).balanceOf(address(this));
        IERC20(token).safeTransferFrom(owner, address(this), amount);
        uint256 received = IERC20(token).balanceOf(address(this)) - balanceBefore;
        if (received == 0) revert InvalidAmount();

        treasuryBalance[owner][token] += received;
        emit TreasuryDeposited(owner, token, received, msg.sender);
    }

    /// @notice Direct permissionless Treasury withdrawal callable anytime regardless of card status.
    function withdrawTreasury(address token, address to, uint256 amount) external nonReentrant {
        _withdrawTreasury(msg.sender, token, to, amount);
    }

    /// @notice Gasless Treasury withdrawal authorized via EIP-712 owner signature.
    function withdrawTreasuryWithSig(
        address owner,
        address token,
        address to,
        uint256 amount,
        uint256 deadline,
        bytes calldata signature
    ) external nonReentrant {
        if (owner == address(0)) revert ZeroAddress();
        if (block.timestamp > deadline) revert SignatureExpired();

        uint256 nonce = nonces[owner];
        bytes32 structHash =
            keccak256(abi.encode(WITHDRAW_TREASURY_TYPEHASH, owner, token, to, amount, nonce, deadline));
        _verifyOwnerSig(owner, structHash, signature);
        nonces[owner] = nonce + 1;

        _withdrawTreasury(owner, token, to, amount);
    }

    /// @notice Issues a new scoped VirtualCard bound to `msg.sender`'s Treasury.
    function issueCard(IssueCardParams calldata params) external nonReentrant returns (bytes32 cardId) {
        cardId = _issueCard(msg.sender, params);
    }

    /// @notice Gasless VirtualCard issuance authorized via EIP-712 owner signature.
    function issueCardWithSig(
        address owner,
        IssueCardParams calldata params,
        uint256 deadline,
        bytes calldata signature
    ) external nonReentrant returns (bytes32 cardId) {
        if (owner == address(0)) revert ZeroAddress();
        if (block.timestamp > deadline) revert SignatureExpired();

        uint256 nonce = nonces[owner];
        bytes32 structHash = _hashIssueCard(owner, params, nonce, deadline);
        _verifyOwnerSig(owner, structHash, signature);
        nonces[owner] = nonce + 1;

        cardId = _issueCard(owner, params);
    }

    /// @notice Freezes or unfreezes a VirtualCard.
    function setCardFrozen(bytes32 cardId, bool frozen) external {
        _setCardFrozen(msg.sender, cardId, frozen);
    }

    /// @notice Gasless card freeze/unfreeze authorized via EIP-712 owner signature.
    function setCardFrozenWithSig(
        address owner,
        bytes32 cardId,
        bool frozen,
        uint256 deadline,
        bytes calldata signature
    ) external nonReentrant {
        if (owner == address(0)) revert ZeroAddress();
        if (block.timestamp > deadline) revert SignatureExpired();

        VirtualCard storage card = _cards[cardId];
        if (card.owner == address(0)) revert CardNotFound(cardId);
        if (card.owner != owner) revert Unauthorized();
        if (card.revoked) revert CardRevoked(cardId);

        uint256 nonce = nonces[owner];
        bytes32 structHash = keccak256(abi.encode(SET_CARD_FROZEN_TYPEHASH, owner, cardId, frozen, nonce, deadline));
        _verifyOwnerSig(owner, structHash, signature);
        nonces[owner] = nonce + 1;

        card.frozen = frozen;
        emit CardFreezeUpdated(cardId, owner, frozen);
    }

    /// @notice Permanently revokes a VirtualCard.
    function revokeCard(bytes32 cardId) external {
        _revokeCard(msg.sender, cardId);
    }

    /// @notice Gasless permanent card revocation authorized via EIP-712 owner signature.
    function revokeCardWithSig(address owner, bytes32 cardId, uint256 deadline, bytes calldata signature)
        external
        nonReentrant
    {
        if (owner == address(0)) revert ZeroAddress();
        if (block.timestamp > deadline) revert SignatureExpired();

        VirtualCard storage card = _cards[cardId];
        if (card.owner == address(0)) revert CardNotFound(cardId);
        if (card.owner != owner) revert Unauthorized();
        if (card.revoked) revert CardRevoked(cardId);

        uint256 nonce = nonces[owner];
        bytes32 structHash = keccak256(abi.encode(REVOKE_CARD_TYPEHASH, owner, cardId, nonce, deadline));
        _verifyOwnerSig(owner, structHash, signature);
        nonces[owner] = nonce + 1;

        card.revoked = true;
        emit CardPermanentlyRevoked(cardId, owner);
    }

    /// @notice Updates the allowed merchant handles on a VirtualCard.
    function setCardMerchantAllowlist(bytes32 cardId, bytes32[] calldata handles, bool allowed) external {
        _setCardMerchantAllowlist(msg.sender, cardId, handles, allowed);
    }

    /// @notice Gasless merchant allowlist update authorized via EIP-712 owner signature.
    function setCardMerchantAllowlistWithSig(
        address owner,
        bytes32 cardId,
        bytes32[] calldata handles,
        bool allowed,
        uint256 deadline,
        bytes calldata signature
    ) external nonReentrant {
        if (owner == address(0)) revert ZeroAddress();
        if (block.timestamp > deadline) revert SignatureExpired();

        VirtualCard storage card = _cards[cardId];
        if (card.owner == address(0)) revert CardNotFound(cardId);
        if (card.owner != owner) revert Unauthorized();
        if (card.revoked) revert CardRevoked(cardId);

        uint256 nonce = nonces[owner];
        bytes32 structHash = keccak256(
            abi.encode(
                SET_CARD_MERCHANT_ALLOWLIST_TYPEHASH,
                owner,
                cardId,
                keccak256(abi.encodePacked(handles)),
                allowed,
                nonce,
                deadline
            )
        );
        _verifyOwnerSig(owner, structHash, signature);
        nonces[owner] = nonce + 1;

        for (uint256 i; i < handles.length; ++i) {
            cardMerchantAllowed[cardId][handles[i]] = allowed;
        }
        emit CardMerchantAllowlistUpdated(cardId, handles, allowed);
    }

    /// @notice Settles an off-chain ChargeQuote using a scoped VirtualCard spend intent.
    function settleCharge(
        ChargeQuote calldata quote,
        bytes calldata merchantSig,
        CardSpendIntent calldata intent,
        bytes calldata cardSig
    ) external nonReentrant {
        (address cardOwner, address preferredToken) = _validateSettlement(quote, merchantSig, intent, cardSig);
        _executeSettlement(quote, intent, cardOwner, preferredToken, 0, msg.data[:0]);
    }

    /// @notice Settles a ChargeQuote via the configured ISettlementRouter when token != merchant.preferredToken.
    function settleChargeRouted(
        ChargeQuote calldata quote,
        bytes calldata merchantSig,
        CardSpendIntent calldata intent,
        bytes calldata cardSig,
        uint256 minAmountOut,
        bytes calldata routeData
    ) external nonReentrant {
        (address cardOwner, address preferredToken) = _validateSettlement(quote, merchantSig, intent, cardSig);
        _executeSettlement(quote, intent, cardOwner, preferredToken, minAmountOut, routeData);
    }

    /// @notice Enables or disables a token for new Treasury deposits and card issuance.
    function setSupportedToken(address token, bool supported) external onlyOwner {
        if (token == address(0)) revert ZeroAddress();
        supportedTokens[token] = supported;
        emit SupportedTokenUpdated(token, supported);
    }

    /// @notice Updates the additive platform fee rate and recipient (hard-capped by `MAX_FEE_BPS`).
    function setFeeConfig(uint16 newFeeBps, address newRecipient) external onlyOwner {
        if (newRecipient == address(0)) revert ZeroAddress();
        if (newFeeBps > MAX_FEE_BPS) revert InvalidFeeBps();
        feeBps = newFeeBps;
        feeRecipient = newRecipient;
        emit FeeConfigUpdated(newFeeBps, newRecipient);
    }

    /// @notice Swaps the pluggable signature verifier (e.g. ECDSA -> ML-DSA-65 / ERC-1271).
    function setSignatureVerifier(address newVerifier) external onlyOwner {
        if (newVerifier == address(0)) revert ZeroAddress();
        signatureVerifier = ISignatureVerifier(newVerifier);
        emit SignatureVerifierUpdated(newVerifier);
    }

    /// @notice Updates the optional external settlement router (`address(0)` disables cross-token routing).
    function setSettlementRouter(address newRouter) external onlyOwner {
        settlementRouter = ISettlementRouter(newRouter);
        emit SettlementRouterUpdated(newRouter);
    }

    /*//////////////////////////////////////////////////////////////
                          USER-FACING READ-ONLY
    //////////////////////////////////////////////////////////////*/

    // solhint-disable-next-line func-name-mixedcase
    function DOMAIN_SEPARATOR() external view returns (bytes32) {
        return _domainSeparatorV4();
    }

    /// @notice Computes the deterministic `cardId` for `(owner, seq)` on this chain and vault.
    function predictCardId(address owner, uint256 seq) public view returns (bytes32) {
        return keccak256(abi.encode(block.chainid, address(this), owner, seq));
    }

    /// @notice Computes the parameter-bound EIP-3009 authorization nonce for `depositWithAuthorization`.
    function depositAuthorizationNonce(address owner, address token, uint256 amount, bytes32 salt)
        public
        view
        returns (bytes32)
    {
        return keccak256(abi.encode(address(this), owner, token, amount, salt));
    }

    /// @notice Calculates the additive platform fee using ceiling division so micro-payments do not round to zero.
    function quoteFee(uint256 amount) public view returns (uint256) {
        uint16 currentFeeBps = feeBps;
        if (currentFeeBps == 0 || amount == 0) return 0;
        return (amount * currentFeeBps + 9_999) / 10_000;
    }

    /// @notice Returns the full VirtualCard struct for `cardId`.
    function getCard(bytes32 cardId) external view returns (VirtualCard memory) {
        return _cards[cardId];
    }

    /// @notice Returns remaining daily budget for `cardId`, accounting for UTC-day rollover.
    function remainingDailyBudget(bytes32 cardId) external view returns (uint256) {
        VirtualCard storage card = _cards[cardId];
        if (card.owner == address(0)) return 0;
        uint256 limit = card.dailyLimit;
        if (limit == 0) return type(uint256).max;

        uint64 today = uint64(block.timestamp / 1 days);
        uint256 spentToday = today > card.lastSpendDay ? 0 : card.spentToday;
        return limit > spentToday ? limit - spentToday : 0;
    }

    /// @notice Returns the on-chain settlement receipt for `chargeId`.
    function getSettlementReceipt(bytes32 chargeId) external view returns (SettlementReceipt memory) {
        return settledCharges[chargeId];
    }

    /// @notice Returns true if `handleHash` is permitted for `cardId` (or if allowlisting is disabled on an existing card).
    function isMerchantAllowed(bytes32 cardId, bytes32 handleHash) external view returns (bool) {
        VirtualCard storage card = _cards[cardId];
        if (card.owner == address(0)) return false;
        return !card.allowlistEnabled || cardMerchantAllowed[cardId][handleHash];
    }

    /*//////////////////////////////////////////////////////////////
                       INTERNAL STATE-CHANGING
    //////////////////////////////////////////////////////////////*/

    function _withdrawTreasury(address owner, address token, address to, uint256 amount) internal {
        if (token == address(0) || to == address(0)) revert ZeroAddress();
        if (amount == 0) revert InvalidAmount();

        uint256 available = treasuryBalance[owner][token];
        if (available < amount) revert InsufficientTreasuryBalance(amount, available);

        treasuryBalance[owner][token] = available - amount;
        IERC20(token).safeTransfer(to, amount);

        emit TreasuryWithdrawn(owner, token, to, amount);
    }

    function _issueCard(address owner, IssueCardParams calldata params) internal returns (bytes32 cardId) {
        if (owner == address(0) || params.signer == address(0) || params.token == address(0)) revert ZeroAddress();
        if (!supportedTokens[params.token]) revert UnsupportedToken(params.token);
        if (params.dailyLimit != 0 && params.maxPerTx > params.dailyLimit) revert InvalidLimitHierarchy();
        if (params.totalLimit != 0 && params.dailyLimit > params.totalLimit) revert InvalidLimitHierarchy();
        if (params.totalLimit != 0 && params.maxPerTx > params.totalLimit) revert InvalidLimitHierarchy();

        uint256 seq = cardSeq[owner];
        cardSeq[owner] = seq + 1;
        cardId = predictCardId(owner, seq);

        if (params.expiresAt != 0 && params.expiresAt <= block.timestamp) {
            revert CardExpired(cardId, params.expiresAt);
        }

        VirtualCard storage card = _cards[cardId];
        card.owner = owner;
        card.signer = params.signer;
        card.cardType = params.cardType;
        card.allowlistEnabled = params.allowlistEnabled;
        card.lastSpendDay = uint64(block.timestamp / 1 days);
        card.token = params.token;
        card.expiresAt = params.expiresAt;
        card.maxPerTx = params.maxPerTx;
        card.dailyLimit = params.dailyLimit;
        card.totalLimit = params.totalLimit;

        for (uint256 i; i < params.initialAllowlist.length; ++i) {
            cardMerchantAllowed[cardId][params.initialAllowlist[i]] = true;
        }

        _emitCardIssued(cardId, owner, params);
    }

    function _emitCardIssued(bytes32 cardId, address owner, IssueCardParams calldata params) internal {
        emit CardIssued(
            cardId,
            owner,
            params.signer,
            params.token,
            params.cardType,
            params.maxPerTx,
            params.dailyLimit,
            params.totalLimit,
            params.expiresAt,
            params.allowlistEnabled,
            params.initialAllowlist,
            uint64(block.timestamp)
        );
    }

    function _setCardFrozen(address caller, bytes32 cardId, bool frozen) internal {
        VirtualCard storage card = _cards[cardId];
        if (card.owner == address(0)) revert CardNotFound(cardId);
        if (card.owner != caller) revert Unauthorized();
        if (card.revoked) revert CardRevoked(cardId);

        card.frozen = frozen;
        emit CardFreezeUpdated(cardId, caller, frozen);
    }

    function _revokeCard(address caller, bytes32 cardId) internal {
        VirtualCard storage card = _cards[cardId];
        if (card.owner == address(0)) revert CardNotFound(cardId);
        if (card.owner != caller) revert Unauthorized();
        if (card.revoked) revert CardRevoked(cardId);

        card.revoked = true;
        emit CardPermanentlyRevoked(cardId, caller);
    }

    function _setCardMerchantAllowlist(address caller, bytes32 cardId, bytes32[] calldata handles, bool allowed)
        internal
    {
        VirtualCard storage card = _cards[cardId];
        if (card.owner == address(0)) revert CardNotFound(cardId);
        if (card.owner != caller) revert Unauthorized();
        if (card.revoked) revert CardRevoked(cardId);

        for (uint256 i; i < handles.length; ++i) {
            cardMerchantAllowed[cardId][handles[i]] = allowed;
        }
        emit CardMerchantAllowlistUpdated(cardId, handles, allowed);
    }

    function _executeSettlement(
        ChargeQuote calldata quote,
        CardSpendIntent calldata intent,
        address cardOwner,
        address preferredToken,
        uint256 minAmountOut,
        bytes calldata routeData
    ) internal {
        // 8. Fee & budget checks + 9. Effects before Interactions (CEI)
        uint256 fee = quoteFee(quote.amount);
        if (fee > intent.maxFee) revert FeeExceedsMax(fee, intent.maxFee);

        VirtualCard storage card = _cards[intent.cardId];
        _applyBudgetAndTreasury(card, cardOwner, quote.token, quote.amount + fee, intent.nonce);

        settledCharges[quote.chargeId] = SettlementReceipt({
            cardId: intent.cardId,
            merchantHandleHash: quote.merchantHandleHash,
            owner: cardOwner,
            settledAt: uint64(block.timestamp),
            token: quote.token,
            amount: quote.amount,
            fee: fee
        });

        _routePayout(quote, preferredToken, minAmountOut, routeData);

        if (fee > 0) {
            IERC20(quote.token).safeTransfer(feeRecipient, fee);
        }

        _emitChargeSettled(quote, intent.cardId, card.cardType, cardOwner, fee);
    }

    function _emitChargeSettled(
        ChargeQuote calldata quote,
        bytes32 cardId,
        CardType cardType,
        address cardOwner,
        uint256 fee
    ) internal {
        emit ChargeSettled(
            quote.chargeId,
            cardId,
            cardType,
            cardOwner,
            quote.merchantHandleHash,
            quote.payoutAddress,
            quote.token,
            quote.amount,
            fee
        );
    }

    function _validateSettlement(
        ChargeQuote calldata quote,
        bytes calldata merchantSig,
        CardSpendIntent calldata intent,
        bytes calldata cardSig
    ) internal view returns (address cardOwner, address preferredToken) {
        // 1. Amount & charge binding checks
        if (quote.amount == 0 || quote.amount != intent.amount) revert InvalidAmount();
        if (quote.chargeId != intent.chargeId) revert InvalidCardSignature();

        // 2. Expiry checks
        if (block.timestamp > quote.expiresAt) revert QuoteExpired();
        if (block.timestamp > intent.deadline) revert IntentExpired();

        // 3. Idempotency check
        if (settledCharges[quote.chargeId].settledAt != 0) revert ChargeAlreadySettled(quote.chargeId);

        // 4. Token support & card match
        if (!supportedTokens[quote.token]) revert UnsupportedToken(quote.token);

        VirtualCard storage card = _cards[intent.cardId];
        cardOwner = card.owner;
        if (cardOwner == address(0)) revert CardNotFound(intent.cardId);

        address cardToken = card.token;
        if (cardToken != quote.token) revert TokenMismatch(cardToken, quote.token);

        // 5. Card status & nonce checks
        if (card.revoked) revert CardRevoked(intent.cardId);
        if (card.frozen) revert CardFrozen(intent.cardId);
        if (card.expiresAt != 0 && block.timestamp >= card.expiresAt) {
            revert CardExpired(intent.cardId, card.expiresAt);
        }
        if (intent.nonce != card.spendNonce) revert InvalidNonce(card.spendNonce, intent.nonce);

        // 6. Merchant allowlist check
        if (card.allowlistEnabled && !cardMerchantAllowed[intent.cardId][quote.merchantHandleHash]) {
            revert MerchantNotAllowed(intent.cardId, quote.merchantHandleHash);
        }

        // 7. Confirmation of Payee & dual EIP-712 signature verification
        preferredToken = _verifySettlementSignatures(quote, merchantSig, intent, card.signer, cardSig);
    }

    function _applyBudgetAndTreasury(
        VirtualCard storage card,
        address cardOwner,
        address token,
        uint256 total,
        uint256 expectedNonce
    ) internal {
        uint64 today = uint64(block.timestamp / 1 days);
        uint256 spentToday = today > card.lastSpendDay ? 0 : card.spentToday;

        if (card.maxPerTx != 0 && total > card.maxPerTx) revert MaxPerTxExceeded(total, card.maxPerTx);
        if (card.dailyLimit != 0 && spentToday + total > card.dailyLimit) {
            revert DailyLimitExceeded(total, card.dailyLimit > spentToday ? card.dailyLimit - spentToday : 0);
        }
        if (card.totalLimit != 0 && card.totalSpent + total > card.totalLimit) {
            revert TotalLimitExceeded(total, card.totalLimit > card.totalSpent ? card.totalLimit - card.totalSpent : 0);
        }

        uint256 available = treasuryBalance[cardOwner][token];
        if (available < total) revert InsufficientTreasuryBalance(total, available);

        treasuryBalance[cardOwner][token] = available - total;
        card.spentToday = spentToday + total;
        card.lastSpendDay = today;
        card.totalSpent += total;
        card.spendNonce = expectedNonce + 1;
    }

    function _routePayout(
        ChargeQuote calldata quote,
        address preferredToken,
        uint256 minAmountOut,
        bytes calldata routeData
    ) internal {
        if (quote.token == preferredToken) {
            IERC20(quote.token).safeTransfer(quote.payoutAddress, quote.amount);
            return;
        }

        ISettlementRouter router = settlementRouter;
        if (address(router) == address(0)) revert SettlementRouterNotConfigured();

        IERC20(quote.token).forceApprove(address(router), quote.amount);
        uint256 amountOut = router.settle(
            quote.token, preferredToken, quote.amount, minAmountOut, quote.payoutAddress, routeData
        );
        IERC20(quote.token).forceApprove(address(router), 0);

        if (amountOut == 0 || amountOut < minAmountOut) revert InsufficientRoutedOutput(amountOut, minAmountOut);
    }

    /*//////////////////////////////////////////////////////////////
                          INTERNAL READ-ONLY
    //////////////////////////////////////////////////////////////*/

    function _verifyOwnerSig(address owner, bytes32 structHash, bytes calldata signature) internal view {
        if (!signatureVerifier.verify(owner, _hashTypedDataV4(structHash), signature)) {
            revert InvalidSignature();
        }
    }

    function _verifySettlementSignatures(
        ChargeQuote calldata quote,
        bytes calldata merchantSig,
        CardSpendIntent calldata intent,
        address cardSigner,
        bytes calldata cardSig
    ) internal view returns (address preferredToken) {
        ISignatureVerifier verifier = signatureVerifier;
        preferredToken = _verifyMerchantQuote(verifier, quote, merchantSig);
        _verifyCardIntent(verifier, intent, cardSigner, cardSig);
    }

    function _verifyMerchantQuote(
        ISignatureVerifier verifier,
        ChargeQuote calldata quote,
        bytes calldata merchantSig
    ) internal view returns (address preferredToken) {
        bool verified;
        address quoteSigner;
        (verified, quoteSigner, preferredToken) =
            merchantRegistry.verifyAndGetMerchant(quote.merchantHandleHash, quote.payoutAddress);
        if (!verified) revert MerchantNotVerified(quote.merchantHandleHash);

        bytes32 quoteDigest = _hashTypedDataV4(
            keccak256(
                abi.encode(
                    CHARGE_QUOTE_TYPEHASH,
                    quote.chargeId,
                    quote.merchantHandleHash,
                    quote.token,
                    quote.payoutAddress,
                    quote.amount,
                    quote.expiresAt
                )
            )
        );
        if (!verifier.verify(quoteSigner, quoteDigest, merchantSig)) revert InvalidMerchantSignature();
    }

    function _verifyCardIntent(
        ISignatureVerifier verifier,
        CardSpendIntent calldata intent,
        address cardSigner,
        bytes calldata cardSig
    ) internal view {
        bytes32 intentDigest = _hashTypedDataV4(
            keccak256(
                abi.encode(
                    CARD_SPEND_INTENT_TYPEHASH,
                    intent.cardId,
                    intent.chargeId,
                    intent.amount,
                    intent.maxFee,
                    intent.deadline,
                    intent.nonce
                )
            )
        );
        if (!verifier.verify(cardSigner, intentDigest, cardSig)) revert InvalidCardSignature();
    }

    function _hashIssueCard(address owner, IssueCardParams calldata params, uint256 nonce, uint256 deadline)
        internal
        pure
        returns (bytes32)
    {
        bytes memory head = abi.encode(
            ISSUE_CARD_TYPEHASH,
            owner,
            params.signer,
            params.token,
            uint8(params.cardType),
            params.maxPerTx,
            params.dailyLimit
        );
        bytes memory tail = abi.encode(
            params.totalLimit,
            params.expiresAt,
            params.allowlistEnabled,
            keccak256(abi.encodePacked(params.initialAllowlist)),
            nonce,
            deadline
        );
        return keccak256(bytes.concat(head, tail));
    }
}
