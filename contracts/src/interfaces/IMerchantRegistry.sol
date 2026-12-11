// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

/// @title IMerchantRegistry
/// @notice Confirmation of Payee (CoP) registry mapping normalized merchant @handles to payout and quote-signing keys.
/// @custom:security-contact security@kyrin.pay
interface IMerchantRegistry {
    /*//////////////////////////////////////////////////////////////
                            TYPE DECLARATIONS
    //////////////////////////////////////////////////////////////*/

    struct Merchant {
        address owner;
        address payoutAddress;
        address quoteSigner;
        address preferredToken;
        bool active;
        string handle;
    }

    /*//////////////////////////////////////////////////////////////
                                 EVENTS
    //////////////////////////////////////////////////////////////*/

    event MerchantRegistered(
        bytes32 indexed handleHash,
        address indexed owner,
        address payoutAddress,
        address quoteSigner,
        address preferredToken,
        string handle
    );

    event MerchantUpdated(
        bytes32 indexed handleHash,
        address indexed owner,
        address payoutAddress,
        address quoteSigner,
        address preferredToken,
        bool active
    );

    event SignatureVerifierUpdated(address indexed newVerifier);

    /*//////////////////////////////////////////////////////////////
                                 ERRORS
    //////////////////////////////////////////////////////////////*/

    error ZeroAddress();
    error InvalidHandle();
    error HandleAlreadyTaken();
    error MerchantNotFound();
    error Unauthorized();
    error SignatureExpired();
    error InvalidSignature();

    /*//////////////////////////////////////////////////////////////
                       STATE-CHANGING FUNCTIONS
    //////////////////////////////////////////////////////////////*/

    function registerMerchant(
        string calldata handle,
        address payoutAddress,
        address quoteSigner,
        address preferredToken
    ) external returns (bytes32 handleHash);

    function registerMerchantWithSig(
        address owner,
        string calldata handle,
        address payoutAddress,
        address quoteSigner,
        address preferredToken,
        uint256 deadline,
        bytes calldata signature
    ) external returns (bytes32 handleHash);

    function updateMerchant(
        bytes32 handleHash,
        address payoutAddress,
        address quoteSigner,
        address preferredToken,
        bool active
    ) external;

    function updateMerchantWithSig(
        address owner,
        bytes32 handleHash,
        address payoutAddress,
        address quoteSigner,
        address preferredToken,
        bool active,
        uint256 deadline,
        bytes calldata signature
    ) external;

    function setSignatureVerifier(address newVerifier) external;

    /*//////////////////////////////////////////////////////////////
                          READ-ONLY FUNCTIONS
    //////////////////////////////////////////////////////////////*/

    function getMerchant(bytes32 handleHash) external view returns (Merchant memory);

    function verifyMerchant(bytes32 handleHash, address payoutAddress, address quoteSigner)
        external
        view
        returns (bool);

    function verifyAndGetMerchant(bytes32 handleHash, address payoutAddress)
        external
        view
        returns (bool valid, address quoteSigner, address preferredToken);
}
