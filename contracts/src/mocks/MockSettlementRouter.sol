// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {SafeERC20} from "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import {ISettlementRouter} from "../interfaces/ISettlementRouter.sol";

/// @title MockSettlementRouter
/// @notice Local 1:1 token swap settlement router implementing ISettlementRouter for testing `settleChargeRouted`.
contract MockSettlementRouter is ISettlementRouter {
    using SafeERC20 for IERC20;

    error SlippageExceeded(uint256 amountOut, uint256 minAmountOut);

    /// @inheritdoc ISettlementRouter
    function settle(
        address tokenIn,
        address tokenOut,
        uint256 amountIn,
        uint256 minAmountOut,
        address recipient,
        bytes calldata routeData
    ) external override returns (uint256 amountOut) {
        IERC20(tokenIn).safeTransferFrom(msg.sender, address(this), amountIn);

        // Optional custom output override via abi.encode(uint256 customOut) for slippage testing; defaults 1:1.
        amountOut = routeData.length == 32 ? abi.decode(routeData, (uint256)) : amountIn;
        if (amountOut < minAmountOut) revert SlippageExceeded(amountOut, minAmountOut);

        IERC20(tokenOut).safeTransfer(recipient, amountOut);
    }
}
