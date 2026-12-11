// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {ECDSA} from "@openzeppelin/contracts/utils/cryptography/ECDSA.sol";
import {ISignatureVerifier} from "./interfaces/ISignatureVerifier.sol";

/// @title ECDSAVerifier
/// @notice Standard 65-byte ECDSA signature verifier implementing ISignatureVerifier.
/// @custom:security-contact security@kyrin.pay
contract ECDSAVerifier is ISignatureVerifier {
    /*//////////////////////////////////////////////////////////////
                          READ-ONLY FUNCTIONS
    //////////////////////////////////////////////////////////////*/

    /// @inheritdoc ISignatureVerifier
    function verify(address expectedSigner, bytes32 digest, bytes calldata signature)
        external
        pure
        override
        returns (bool)
    {
        if (expectedSigner == address(0)) return false;
        (address recovered, ECDSA.RecoverError err,) = ECDSA.tryRecover(digest, signature);
        return err == ECDSA.RecoverError.NoError && recovered == expectedSigner;
    }
}
