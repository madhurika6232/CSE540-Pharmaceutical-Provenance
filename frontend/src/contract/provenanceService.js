import { Interface } from 'ethers'

import {
  CONTRACT_ADDRESS,
  CONTRACT_ABI,
} from './contractConfig'

const STATUS_LABELS = {
  0: 'Manufactured',
  1: 'In Transit',
  2: 'At Pharmacy',
  3: 'Dispensed',
  4: 'Recalled',
}

/*
 * Known registration blocks for the existing
 * Polygon Amoy demonstration batches.
 *
 * These are real blockchain block numbers.
 */
const KNOWN_BATCH_BLOCKS = {
  'MED-AMOY-001': 52900784,
  'MED-AMOY-002': 54429600,
  'MED-AMOY-003': 54430750,
}

/*
 * All of our current demo lifecycles complete within
 * a small number of blocks.
 *
 * 5000 gives plenty of room while avoiding a scan
 * from contract deployment to the latest Amoy block.
 */
const HISTORY_BLOCK_WINDOW = 5000

const BLOCK_CHUNK_SIZE = 4000

const RPC_DELAY_MS = 100

const MAX_RETRIES = 3

const STORAGE_KEY =
  'pharmatrace-batch-registration-blocks'

const delay = (milliseconds) =>
  new Promise((resolve) =>
    setTimeout(resolve, milliseconds)
  )

const shortenAddress = (address) => {
  if (!address) {
    return ''
  }

  return `${address.slice(0, 6)}...${address.slice(-4)}`
}

// =========================================================
// LOCAL REGISTRATION BLOCK INDEX
// =========================================================

function getStoredBatchBlocks() {
  try {
    const stored =
      localStorage.getItem(
        STORAGE_KEY
      )

    if (!stored) {
      return {}
    }

    return JSON.parse(stored)
  } catch {
    return {}
  }
}

export function saveBatchRegistrationBlock(
  batchId,
  blockNumber
) {
  if (
    !batchId ||
    !blockNumber
  ) {
    return
  }

  try {
    const stored =
      getStoredBatchBlocks()

    stored[batchId] =
      Number(blockNumber)

    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify(stored)
    )
  } catch (error) {
    console.warn(
      'Unable to save batch registration block:',
      error
    )
  }
}

function getBatchStartBlock(batchId) {
  /*
   * First use the permanent known demo index.
   */
  if (KNOWN_BATCH_BLOCKS[batchId]) {
    return KNOWN_BATCH_BLOCKS[
      batchId
    ]
  }

  /*
   * Then check registrations performed by this
   * browser in future sessions.
   */
  const stored =
    getStoredBatchBlocks()

  if (stored[batchId]) {
    return Number(
      stored[batchId]
    )
  }

  return null
}

// =========================================================
// RPC HELPERS
// =========================================================

const isRateLimitError = (error) => {
  const message = String(
    error?.message ??
      error?.error?.message ??
      ''
  ).toLowerCase()

  const status =
    error?.status ??
    error?.error?.data?.httpStatus

  return (
    status === 429 ||
    message.includes('rate limit') ||
    message.includes('rate limited') ||
    message.includes('429')
  )
}

async function getLogsWithRetry(
  provider,
  fromBlock,
  toBlock
) {
  let attempt = 0

  while (
    attempt < MAX_RETRIES
  ) {
    try {
      return await provider.getLogs({
        address:
          CONTRACT_ADDRESS,

        fromBlock,
        toBlock,
      })
    } catch (error) {
      attempt += 1

      if (
        !isRateLimitError(
          error
        ) ||
        attempt >=
          MAX_RETRIES
      ) {
        throw error
      }

      await delay(
        attempt * 750
      )
    }
  }

  return []
}

async function getContractLogs(
  provider,
  fromBlock,
  toBlock
) {
  const logs = []

  for (
    let startBlock =
      fromBlock;
    startBlock <= toBlock;
    startBlock +=
      BLOCK_CHUNK_SIZE
  ) {
    const endBlock =
      Math.min(
        startBlock +
          BLOCK_CHUNK_SIZE -
          1,
        toBlock
      )

    const chunkLogs =
      await getLogsWithRetry(
        provider,
        startBlock,
        endBlock
      )

    logs.push(
      ...chunkLogs
    )

    await delay(
      RPC_DELAY_MS
    )
  }

  return logs
}

// =========================================================
// EVENT DECODING
// =========================================================

function createHistoryEvent(
  parsedLog,
  blockchainLog
) {
  const {
    name,
    args,
  } = parsedLog

  const baseEvent = {
    blockNumber:
      blockchainLog.blockNumber,

    transactionHash:
      blockchainLog
        .transactionHash,

    logIndex:
      blockchainLog.index,
  }

  // ---------------------------------------------------------
  // REGISTERED
  // ---------------------------------------------------------

  if (
    name ===
    'BatchRegistered'
  ) {
    return {
      ...baseEvent,

      batchId:
        args.batchId,

      type:
        'registered',

      title:
        'Batch Registered',

      description:
        `Manufacturer ${shortenAddress(
          args.manufacturer
        )} registered the pharmaceutical batch.`,
    }
  }

  // ---------------------------------------------------------
  // CUSTODY
  // ---------------------------------------------------------

  if (
    name ===
    'CustodyTransferred'
  ) {
    return {
      ...baseEvent,

      batchId:
        args.batchId,

      type:
        'custody',

      title:
        'Custody Transferred',

      description:
        `${shortenAddress(
          args.previousCustodian
        )} → ${shortenAddress(
          args.newCustodian
        )}`,
    }
  }

  // ---------------------------------------------------------
  // STATUS
  // ---------------------------------------------------------

  if (
    name ===
    'BatchStatusUpdated'
  ) {
    const status =
      Number(
        args.newStatus
      )

    return {
      ...baseEvent,

      batchId:
        args.batchId,

      type:
        'status',

      title:
        'Status Updated',

      description:
        `Lifecycle status changed to ${
          STATUS_LABELS[
            status
          ] ??
          `Status ${status}`
        }.`,

      status,
    }
  }

  // ---------------------------------------------------------
  // VERIFIED
  // ---------------------------------------------------------

  if (
    name ===
    'BatchVerified'
  ) {
    return {
      ...baseEvent,

      batchId:
        args.batchId,

      type:
        'verified',

      title:
        'Regulator Verified',

      description:
        `Verified by regulator ${shortenAddress(
          args.regulator
        )}.`,
    }
  }

  // ---------------------------------------------------------
  // FLAGGED
  // ---------------------------------------------------------

  if (
    name ===
    'BatchFlagged'
  ) {
    return {
      ...baseEvent,

      batchId:
        args.batchId,

      type:
        'flagged',

      title:
        'Batch Flagged',

      description:
        `${args.reason} — regulator ${shortenAddress(
          args.regulator
        )}`,
    }
  }

  // ---------------------------------------------------------
  // RECALLED
  // ---------------------------------------------------------

  if (
    name ===
    'BatchRecalled'
  ) {
    return {
      ...baseEvent,

      batchId:
        args.batchId,

      type:
        'recalled',

      title:
        'Batch Recalled',

      description:
        `${args.reason} — regulator ${shortenAddress(
          args.regulator
        )}`,
    }
  }

  return null
}

// =========================================================
// PROVENANCE
// =========================================================

export async function getBatchProvenance(
  provider,
  batchId
) {
  const normalizedBatchId =
    batchId.trim()

  const startBlock =
    getBatchStartBlock(
      normalizedBatchId
    )

  /*
   * We intentionally do NOT perform an enormous
   * deployment-to-latest scan for an unknown batch.
   *
   * Current batch verification still works through
   * getBatch(). Historical lookup requires an indexed
   * registration block.
   */
  if (!startBlock) {
    throw new Error(
      'Registration block is not indexed for this batch.'
    )
  }

  const latestBlock =
    await provider.getBlockNumber()

  const endBlock =
    Math.min(
      startBlock +
        HISTORY_BLOCK_WINDOW,
      latestBlock
    )

  const contractInterface =
    new Interface(
      CONTRACT_ABI
    )

  /*
   * Instead of scanning ~1.5 million blocks,
   * MED-AMOY-001 now scans only ~5000.
   *
   * MED-AMOY-002 and MED-AMOY-003 likewise scan
   * only their own lifecycle windows.
   */
  const logs =
    await getContractLogs(
      provider,
      startBlock,
      endBlock
    )

  const events = []

  // =========================================================
  // DECODE AND FILTER
  // =========================================================

  for (const log of logs) {
    let parsedLog

    try {
      parsedLog =
        contractInterface.parseLog({
          topics:
            log.topics,

          data:
            log.data,
        })
    } catch {
      continue
    }

    if (!parsedLog) {
      continue
    }

    const historyEvent =
      createHistoryEvent(
        parsedLog,
        log
      )

    if (!historyEvent) {
      continue
    }

    if (
      historyEvent.batchId !==
      normalizedBatchId
    ) {
      continue
    }

    events.push(
      historyEvent
    )
  }

  // =========================================================
  // ORDER EVENTS
  // =========================================================

  events.sort(
    (a, b) => {
      if (
        a.blockNumber !==
        b.blockNumber
      ) {
        return (
          a.blockNumber -
          b.blockNumber
        )
      }

      return (
        a.logIndex -
        b.logIndex
      )
    }
  )

  // =========================================================
  // TIMESTAMPS
  // =========================================================

  const blockCache =
    new Map()

  for (
    const event of events
  ) {
    let block =
      blockCache.get(
        event.blockNumber
      )

    if (!block) {
      try {
        block =
          await provider.getBlock(
            event.blockNumber
          )

        blockCache.set(
          event.blockNumber,
          block
        )
      } catch (error) {
        console.warn(
          `Unable to retrieve block ${event.blockNumber}:`,
          error
        )

        block = null
      }
    }

    event.timestamp =
      block?.timestamp ??
      null
  }

  return events
}