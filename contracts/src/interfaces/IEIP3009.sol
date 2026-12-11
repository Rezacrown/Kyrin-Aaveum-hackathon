// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

/// @title IEIP3009
/// @notice EIP-3009 gasless transfer-with-authorization interface supported by tUSD8 and USDC.
/// @custom:security-contact security@kyrin.pay
interface IEIP3009 {
    /// @notice Executes a signed EIP-3009 transfer to `to` (which must equal `msg.sender`).
    function receiveWithAuthorization(
        address from,
        address to,
        uint256 value,
        uint256 validAfter,
        uint256 validBefore,
        bytes32 nonce,
        uint8 v,
        bytes32 r,
        bytes32 s
    ) external;
}
