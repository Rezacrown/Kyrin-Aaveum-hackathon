// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

/// @title ISignatureVerifier
/// @notice Pluggable EIP-712 digest verification seam (ECDSA in v1; QDay Phase 2 ML-DSA-65 or ERC-1271 later).
/// @custom:security-contact security@kyrin.pay
interface ISignatureVerifier {
    /// @notice Verifies `signature` over `digest` for `expectedSigner`.
    function verify(address expectedSigner, bytes32 digest, bytes calldata signature) external view returns (bool);
}
