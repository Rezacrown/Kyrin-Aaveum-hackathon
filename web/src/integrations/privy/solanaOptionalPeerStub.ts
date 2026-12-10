/**
 * Lightweight stub for @privy-io/react-auth optional Solana peer dependencies
 * (@solana/kit, @solana-program/system, @solana-program/token).
 *
 * Kyrin is EVM-only; Privy's ESM bundle statically imports these optional
 * Solana symbols even when only EVM embedded/external wallets are configured.
 */

const unsupported = (symbol: string): never => {
  throw new Error(
    `Optional Privy Solana dependency (${symbol}) is not enabled in Kyrin.`,
  );
};

// @solana/kit
export const address = (..._args: unknown[]) => unsupported("@solana/kit:address");
export const appendTransactionMessageInstruction = (..._args: unknown[]) =>
  unsupported("@solana/kit:appendTransactionMessageInstruction");
export const appendTransactionMessageInstructions = (..._args: unknown[]) =>
  unsupported("@solana/kit:appendTransactionMessageInstructions");
export const blockhash = (..._args: unknown[]) =>
  unsupported("@solana/kit:blockhash");
export const compileTransaction = (..._args: unknown[]) =>
  unsupported("@solana/kit:compileTransaction");
export const createTransactionMessage = (..._args: unknown[]) =>
  unsupported("@solana/kit:createTransactionMessage");
export const decompileTransactionMessage = (..._args: unknown[]) =>
  unsupported("@solana/kit:decompileTransactionMessage");
export const fetchAddressesForLookupTables = (..._args: unknown[]) =>
  unsupported("@solana/kit:fetchAddressesForLookupTables");
export const getAddressEncoder = (..._args: unknown[]) =>
  unsupported("@solana/kit:getAddressEncoder");
export const getBase58Decoder = (..._args: unknown[]) =>
  unsupported("@solana/kit:getBase58Decoder");
export const getBase58Encoder = (..._args: unknown[]) =>
  unsupported("@solana/kit:getBase58Encoder");
export const getBase64Decoder = (..._args: unknown[]) =>
  unsupported("@solana/kit:getBase64Decoder");
export const getCompiledTransactionMessageDecoder = (..._args: unknown[]) =>
  unsupported("@solana/kit:getCompiledTransactionMessageDecoder");
export const getProgramDerivedAddress = (..._args: unknown[]) =>
  unsupported("@solana/kit:getProgramDerivedAddress");
export const getTransactionDecoder = (..._args: unknown[]) =>
  unsupported("@solana/kit:getTransactionDecoder");
export const getTransactionEncoder = (..._args: unknown[]) =>
  unsupported("@solana/kit:getTransactionEncoder");
export const getU64Encoder = (..._args: unknown[]) =>
  unsupported("@solana/kit:getU64Encoder");
export const getUtf8Encoder = (..._args: unknown[]) =>
  unsupported("@solana/kit:getUtf8Encoder");
export const isAddress = (..._args: unknown[]) => false;
export const isSome = (..._args: unknown[]) => false;
export const pipe = (..._args: unknown[]) => unsupported("@solana/kit:pipe");
export const setTransactionMessageFeePayer = (..._args: unknown[]) =>
  unsupported("@solana/kit:setTransactionMessageFeePayer");
export const setTransactionMessageFeePayerSigner = (..._args: unknown[]) =>
  unsupported("@solana/kit:setTransactionMessageFeePayerSigner");
export const setTransactionMessageLifetimeUsingBlockhash = (..._args: unknown[]) =>
  unsupported("@solana/kit:setTransactionMessageLifetimeUsingBlockhash");

// @solana-program/system
export const getTransferSolInstruction = (..._args: unknown[]) =>
  unsupported("@solana-program/system:getTransferSolInstruction");

// @solana-program/token
export const findAssociatedTokenPda = (..._args: unknown[]) =>
  unsupported("@solana-program/token:findAssociatedTokenPda");
export const getCreateAssociatedTokenIdempotentInstruction = (
  ..._args: unknown[]
) =>
  unsupported(
    "@solana-program/token:getCreateAssociatedTokenIdempotentInstruction",
  );
export const getTransferInstruction = (..._args: unknown[]) =>
  unsupported("@solana-program/token:getTransferInstruction");
