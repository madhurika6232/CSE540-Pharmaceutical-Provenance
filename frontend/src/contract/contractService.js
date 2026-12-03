import {
  BrowserProvider,
  JsonRpcProvider,
  Contract,
} from 'ethers'

import {
  CONTRACT_ADDRESS,
  CONTRACT_ABI,
} from './contractConfig'

const AMOY_CHAIN_ID = 80002n

const AMOY_RPC_URL =
  'https://polygon-amoy-bor-rpc.publicnode.com'

/*
 * Dedicated read-only provider.
 *
 * Consumer reads and historical queries do not
 * require MetaMask.
 */
const readProvider =
  new JsonRpcProvider(
    AMOY_RPC_URL,
    Number(AMOY_CHAIN_ID),
    {
      staticNetwork: true,
    }
  )

// =========================================================
// READ PROVIDER
// =========================================================

export function getReadProvider() {
  return readProvider
}

// =========================================================
// READ CONTRACT
// =========================================================

export function getReadContract() {
  return new Contract(
    CONTRACT_ADDRESS,
    CONTRACT_ABI,
    readProvider
  )
}

// =========================================================
// WRITE CONTRACT
// =========================================================

export async function getWriteContract() {
  if (!window.ethereum) {
    throw new Error(
      'MetaMask is not installed.'
    )
  }

  const provider =
    new BrowserProvider(
      window.ethereum
    )

  const network =
    await provider.getNetwork()

  if (
    network.chainId !==
    AMOY_CHAIN_ID
  ) {
    throw new Error(
      'Please switch MetaMask to Polygon Amoy Testnet.'
    )
  }

  const accounts =
    await provider.send(
      'eth_requestAccounts',
      []
    )

  if (!accounts.length) {
    throw new Error(
      'No MetaMask account is connected.'
    )
  }

  const signer =
    await provider.getSigner()

  const contract =
    new Contract(
      CONTRACT_ADDRESS,
      CONTRACT_ABI,
      signer
    )

  return {
    provider,
    signer,
    contract,
  }
}

// =========================================================
// TRANSACTION CONFIRMATION
// =========================================================

export async function waitForTransaction(
  transaction,
  timeoutMs = 45000
) {
  const confirmation =
    transaction
      .wait()
      .then((receipt) => ({
        timedOut: false,
        receipt,
      }))

  const timeout =
    new Promise((resolve) => {
      setTimeout(
        () =>
          resolve({
            timedOut: true,
            receipt: null,
          }),
        timeoutMs
      )
    })

  return Promise.race([
    confirmation,
    timeout,
  ])
}

// =========================================================
// TRANSACTION ERROR HANDLING
// =========================================================

export function getTransactionError(
  error
) {
  console.error(error)

  if (error?.code === 4001) {
    return (
      'Transaction rejected in MetaMask.'
    )
  }

  if (
    error?.code ===
    'ACTION_REJECTED'
  ) {
    return (
      'Transaction rejected in MetaMask.'
    )
  }

  if (
    error?.revert?.args?.[0]
  ) {
    return error.revert.args[0]
  }

  if (error?.reason) {
    return error.reason
  }

  if (
    error?.info?.error?.message
  ) {
    const rpcMessage =
      error.info.error.message

    const executionMatch =
      rpcMessage.match(
        /execution reverted:\s*"?([^"]+)"?/i
      )

    if (executionMatch?.[1]) {
      return executionMatch[1]
    }
  }

  if (error?.shortMessage) {
    return error.shortMessage
  }

  if (error?.message) {
    const reasonMatch =
      error.message.match(
        /reason="([^"]+)"/
      )

    if (reasonMatch?.[1]) {
      return reasonMatch[1]
    }

    const revertMatch =
      error.message.match(
        /execution reverted(?::\s*"([^"]+)")?/i
      )

    if (revertMatch?.[1]) {
      return revertMatch[1]
    }
  }

  return (
    'Blockchain transaction failed.'
  )
}