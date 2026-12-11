// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

/// @title ISettlementRouter
/// @notice Optional external settlement adapter seam for cross-token or cross-chain merchant payouts.
/// @custom:security-contact security@kyrin.pay
interface ISettlementRouter {
    /// @notice Routes `amountIn` of `tokenIn` into `tokenOut` and delivers at least `minAmountOut` to `recipient`.
    function settle(
        address tokenIn,
        address tokenOut,
        uint256 amountIn,
        uint256 minAmountOut,
        address recipient,
        bytes calldata routeData
    ) external returns (uint256 amountOut);
}
