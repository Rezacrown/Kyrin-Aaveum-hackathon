// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {EIP712} from "@openzeppelin/contracts/utils/cryptography/EIP712.sol";
import {Ownable} from "@openzeppelin/contracts/access/Ownable.sol";
import {Ownable2Step} from "@openzeppelin/contracts/access/Ownable2Step.sol";
import {IMerchantRegistry} from "./interfaces/IMerchantRegistry.sol";
import {ISignatureVerifier} from "./interfaces/ISignatureVerifier.sol";

/// @title MerchantRegistry
/// @notice Confirmation of Payee (CoP) registry mapping normalized lowercase @handles to payout and quote-signing keys.
/// @custom:security-contact security@kyrin.pay
contract MerchantRegistry is IMerchantRegistry, EIP712, Ownable2Step {
    /*//////////////////////////////////////////////////////////////
                            STATE VARIABLES
    //////////////////////////////////////////////////////////////*/

    bytes32 public constant REGISTER_MERCHANT_TYPEHASH = keccak256(
        "RegisterMerchant(address owner,bytes32 handleHash,address payoutAddress,address quoteSigner,address preferredToken,uint256 nonce,uint256 deadline)"
    );

    bytes32 public constant UPDATE_MERCHANT_TYPEHASH = keccak256(
        "UpdateMerchant(address owner,bytes32 handleHash,address payoutAddress,address quoteSigner,address preferredToken,bool active,uint256 nonce,uint256 deadline)"
    );

    ISignatureVerifier public signatureVerifier;

    mapping(bytes32 handleHash => Merchant merchant) public merchants;
    mapping(address owner => uint256 nonce) public nonces;

    /*//////////////////////////////////////////////////////////////
                              CONSTRUCTOR
    //////////////////////////////////////////////////////////////*/

    constructor(address signatureVerifier_, address initialOwner)
        EIP712("KyrinMerchantRegistry", "1")
        Ownable(initialOwner)
    {
        if (signatureVerifier_ == address(0) || initialOwner == address(0)) revert ZeroAddress();
        signatureVerifier = ISignatureVerifier(signatureVerifier_);
    }

    /*//////////////////////////////////////////////////////////////
                       USER-FACING STATE-CHANGING
    //////////////////////////////////////////////////////////////*/

    /// @inheritdoc IMerchantRegistry
    function registerMerchant(
        string calldata handle,
        address payoutAddress,
        address quoteSigner,
        address preferredToken
    ) external override returns (bytes32 handleHash) {
        handleHash = _registerMerchant(msg.sender, handle, payoutAddress, quoteSigner, preferredToken);
    }

    /// @inheritdoc IMerchantRegistry
    function registerMerchantWithSig(
        address owner,
        string calldata handle,
        address payoutAddress,
        address quoteSigner,
        address preferredToken,
        uint256 deadline,
        bytes calldata signature
    ) external override returns (bytes32 handleHash) {
        if (owner == address(0) || payoutAddress == address(0) || quoteSigner == address(0) || preferredToken == address(0)) {
            revert ZeroAddress();
        }
        if (block.timestamp > deadline) revert SignatureExpired();

        string memory normalized;
        (normalized, handleHash) = _normalizeHandle(handle);
        if (merchants[handleHash].owner != address(0)) revert HandleAlreadyTaken();

        uint256 nonce = nonces[owner];
        bytes32 structHash = keccak256(
            abi.encode(
                REGISTER_MERCHANT_TYPEHASH,
                owner,
                handleHash,
                payoutAddress,
                quoteSigner,
                preferredToken,
                nonce,
                deadline
            )
        );
        if (!signatureVerifier.verify(owner, _hashTypedDataV4(structHash), signature)) {
            revert InvalidSignature();
        }

        nonces[owner] = nonce + 1;
        _storeMerchant(handleHash, normalized, owner, payoutAddress, quoteSigner, preferredToken);
    }

    /// @inheritdoc IMerchantRegistry
    function updateMerchant(
        bytes32 handleHash,
        address payoutAddress,
        address quoteSigner,
        address preferredToken,
        bool active
    ) external override {
        _updateMerchant(msg.sender, handleHash, payoutAddress, quoteSigner, preferredToken, active);
    }

    /// @inheritdoc IMerchantRegistry
    function updateMerchantWithSig(
        address owner,
        bytes32 handleHash,
        address payoutAddress,
        address quoteSigner,
        address preferredToken,
        bool active,
        uint256 deadline,
        bytes calldata signature
    ) external override {
        if (owner == address(0) || payoutAddress == address(0) || quoteSigner == address(0) || preferredToken == address(0)) {
            revert ZeroAddress();
        }
        if (block.timestamp > deadline) revert SignatureExpired();

        Merchant storage m = merchants[handleHash];
        if (m.owner == address(0)) revert MerchantNotFound();
        if (m.owner != owner) revert Unauthorized();

        uint256 nonce = nonces[owner];
        bytes32 structHash = keccak256(
            abi.encode(
                UPDATE_MERCHANT_TYPEHASH,
                owner,
                handleHash,
                payoutAddress,
                quoteSigner,
                preferredToken,
                active,
                nonce,
                deadline
            )
        );
        if (!signatureVerifier.verify(owner, _hashTypedDataV4(structHash), signature)) {
            revert InvalidSignature();
        }

        nonces[owner] = nonce + 1;
        m.payoutAddress = payoutAddress;
        m.quoteSigner = quoteSigner;
        m.preferredToken = preferredToken;
        m.active = active;

        emit MerchantUpdated(handleHash, owner, payoutAddress, quoteSigner, preferredToken, active);
    }

    /// @inheritdoc IMerchantRegistry
    function setSignatureVerifier(address newVerifier) external override onlyOwner {
        if (newVerifier == address(0)) revert ZeroAddress();
        signatureVerifier = ISignatureVerifier(newVerifier);
        emit SignatureVerifierUpdated(newVerifier);
    }

    /*//////////////////////////////////////////////////////////////
                          USER-FACING READ-ONLY
    //////////////////////////////////////////////////////////////*/

    // solhint-disable-next-line func-name-mixedcase
    function DOMAIN_SEPARATOR() external view returns (bytes32) {
        return _domainSeparatorV4();
    }

    /// @inheritdoc IMerchantRegistry
    function getMerchant(bytes32 handleHash) external view override returns (Merchant memory) {
        return merchants[handleHash];
    }

    /// @inheritdoc IMerchantRegistry
    function verifyMerchant(bytes32 handleHash, address payoutAddress, address quoteSigner)
        external
        view
        override
        returns (bool)
    {
        Merchant storage m = merchants[handleHash];
        return m.owner != address(0) && m.active && m.payoutAddress == payoutAddress && m.quoteSigner == quoteSigner;
    }

    /// @inheritdoc IMerchantRegistry
    function verifyAndGetMerchant(bytes32 handleHash, address payoutAddress)
        external
        view
        override
        returns (bool valid, address quoteSigner, address preferredToken)
    {
        Merchant storage m = merchants[handleHash];
        if (m.owner != address(0) && m.active && m.payoutAddress == payoutAddress) {
            return (true, m.quoteSigner, m.preferredToken);
        }
        return (false, address(0), address(0));
    }

    /// @notice Normalizes a raw merchant handle and computes its canonical `keccak256` handle hash.
    function normalizeHandle(string calldata rawHandle)
        external
        pure
        returns (string memory normalized, bytes32 handleHash)
    {
        return _normalizeHandle(rawHandle);
    }

    /*//////////////////////////////////////////////////////////////
                       INTERNAL STATE-CHANGING
    //////////////////////////////////////////////////////////////*/

    function _registerMerchant(
        address owner,
        string calldata handle,
        address payoutAddress,
        address quoteSigner,
        address preferredToken
    ) internal returns (bytes32 handleHash) {
        if (owner == address(0) || payoutAddress == address(0) || quoteSigner == address(0) || preferredToken == address(0)) {
            revert ZeroAddress();
        }
        string memory normalized;
        (normalized, handleHash) = _normalizeHandle(handle);
        if (merchants[handleHash].owner != address(0)) revert HandleAlreadyTaken();
        _storeMerchant(handleHash, normalized, owner, payoutAddress, quoteSigner, preferredToken);
    }

    function _storeMerchant(
        bytes32 handleHash,
        string memory normalized,
        address owner,
        address payoutAddress,
        address quoteSigner,
        address preferredToken
    ) internal {
        merchants[handleHash] = Merchant({
            owner: owner,
            payoutAddress: payoutAddress,
            quoteSigner: quoteSigner,
            preferredToken: preferredToken,
            active: true,
            handle: normalized
        });
        emit MerchantRegistered(handleHash, owner, payoutAddress, quoteSigner, preferredToken, normalized);
    }

    function _updateMerchant(
        address caller,
        bytes32 handleHash,
        address payoutAddress,
        address quoteSigner,
        address preferredToken,
        bool active
    ) internal {
        if (payoutAddress == address(0) || quoteSigner == address(0) || preferredToken == address(0)) {
            revert ZeroAddress();
        }
        Merchant storage m = merchants[handleHash];
        if (m.owner == address(0)) revert MerchantNotFound();
        if (m.owner != caller) revert Unauthorized();

        m.payoutAddress = payoutAddress;
        m.quoteSigner = quoteSigner;
        m.preferredToken = preferredToken;
        m.active = active;

        emit MerchantUpdated(handleHash, caller, payoutAddress, quoteSigner, preferredToken, active);
    }

    /*//////////////////////////////////////////////////////////////
                          INTERNAL READ-ONLY
    //////////////////////////////////////////////////////////////*/

    function _normalizeHandle(string calldata rawHandle)
        internal
        pure
        returns (string memory normalized, bytes32 handleHash)
    {
        bytes calldata raw = bytes(rawHandle);
        uint256 start = (raw.length > 0 && raw[0] == "@") ? 1 : 0;
        uint256 len = raw.length - start;
        if (len < 3 || len > 32) revert InvalidHandle();

        bytes memory out = new bytes(len);
        for (uint256 i; i < len; ++i) {
            bytes1 b = raw[start + i];
            if (b >= 0x41 && b <= 0x5A) {
                out[i] = bytes1(uint8(b) + 32);
            } else if ((b >= 0x61 && b <= 0x7A) || (b >= 0x30 && b <= 0x39) || b == 0x2D) {
                out[i] = b;
            } else {
                revert InvalidHandle();
            }
        }

        if (out[0] == 0x2D || out[len - 1] == 0x2D) revert InvalidHandle();

        normalized = string(out);
        handleHash = keccak256(out);
    }
}
