import { generatePrivateKey, privateKeyToAccount } from "viem/accounts";

export interface GeneratedAgentKeyPair {
  privateKey: `0x${string}`;
  address: `0x${string}`;
}

/**
 * Generates a zero-custody ECDSA signing keypair strictly client-side.
 * The private key is displayed once as KYRIN_AGENT_KEY and never persisted to Kyrin's server.
 */
export function generateAgentKeyPair(): GeneratedAgentKeyPair {
  const privateKey = generatePrivateKey();
  const account = privateKeyToAccount(privateKey);
  return {
    privateKey,
    address: account.address,
  };
}
