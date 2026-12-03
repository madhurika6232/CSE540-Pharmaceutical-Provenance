# PharmaTrace

## Blockchain-Based Pharmaceutical Drug Provenance and Anti-Counterfeit System

**CSE 540 — Engineering Blockchain Applications**  
**Fall B 2026 — Project Group 1**

PharmaTrace is a blockchain-based pharmaceutical provenance and anti-counterfeit prototype built using Solidity, Polygon Amoy, React, ethers.js, Hardhat, and MetaMask.

The system records pharmaceutical batch registration, custody transfers, lifecycle updates, regulatory verification, suspicious-batch flagging, and recalls on a public blockchain. Consumers can use the web application to verify the current state and provenance of a pharmaceutical batch without requiring a blockchain wallet.

> **Academic prototype:** All pharmaceutical products, batches, stakeholder identities, and certificate references used in the demonstration are simulated. No patient, prescription, or real pharmaceutical company data is stored.

---

## Project Overview

Pharmaceutical supply chains involve several independent stakeholders, including manufacturers, distributors, pharmacies, and regulators.

Traditional centralized tracking systems can make it difficult for consumers and other stakeholders to independently verify where a pharmaceutical batch originated, who handled it, and whether regulators identified authenticity or safety concerns.

PharmaTrace demonstrates how blockchain can provide a tamper-evident provenance layer for pharmaceutical batches.

The implemented prototype supports:

- Role-based stakeholder authorization
- Pharmaceutical batch registration
- Manufacturer-to-Distributor custody transfer
- Distributor-to-Pharmacy custody transfer
- Pharmacy receipt and dispensing updates
- Regulatory batch verification
- Suspicious-batch flagging
- Pharmaceutical recalls
- Public consumer verification
- Blockchain event-based provenance history
- Polygon Amoy transaction verification
- Negative/security testing
- Gas-cost analysis

---

## Polygon Amoy Deployment

### Network

**Polygon Amoy Testnet**

Chain ID:

```text
80002
```

### Deployed Contract

```text
0x741cd835A8b08c32C602Dada4fdf04c339F0EE1b
```

### Deployment Block

```text
52898347
```

The demonstrated stakeholder transactions were executed against this deployed smart contract on Polygon Amoy.

---

## System Architecture

PharmaTrace consists of three main layers:

```text
React Web Application
        |
        v
     ethers.js
        |
        +-----------------------+
        |                       |
        v                       v
     MetaMask              Read-Only RPC
        |                       |
        +-----------+-----------+
                    |
                    v
              Polygon Amoy
                    |
                    v
       PharmaceuticalProvenance.sol
```

### Write Transactions

Transactions that modify blockchain state require an authorized stakeholder wallet.

```text
React
  ↓
ethers.js
  ↓
MetaMask
  ↓
Polygon Amoy
  ↓
PharmaceuticalProvenance.sol
```

### Consumer Reads

Consumers do not need MetaMask for public batch verification.

```text
React
  ↓
ethers.js
  ↓
Polygon Amoy Read RPC
  ↓
PharmaceuticalProvenance.sol
```

---

## Stakeholder Model

### Administrator

The wallet that deploys the contract becomes the Administrator.

Responsibilities:

- Appoint trusted Regulators
- Establish the authorization hierarchy

Function:

```solidity
registerRegulator(address account)
```

### Regulator

Responsibilities:

- Approve Manufacturers
- Approve Distributors
- Approve Pharmacies
- Verify pharmaceutical batches
- Flag suspicious batches
- Recall pharmaceutical batches

Functions:

```solidity
registerStakeholder(address account, Role role)
verifyBatch(string batchId)
flagBatch(string batchId, string reason)
recallBatch(string batchId, string reason)
```

### Manufacturer

Responsibilities:

- Register pharmaceutical batches
- Become the initial custodian
- Transfer batches to authorized Distributors

Functions:

```solidity
registerBatch(...)
transferCustody(...)
```

### Distributor

Responsibilities:

- Receive batches from Manufacturers
- Transfer batches to authorized Pharmacies

Function:

```solidity
transferCustody(...)
```

### Pharmacy

Responsibilities:

- Receive pharmaceutical batches
- Record arrival at the pharmacy
- Record final dispensing

Function:

```solidity
updateBatchStatus(...)
```

### Consumer

Consumers do not require a blockchain role.

Consumers can:

- Search using Batch ID
- View pharmaceutical information
- View Manufacturer and current custodian
- View lifecycle status
- View regulatory verification
- View flag and recall warnings
- View blockchain provenance events
- Open transactions in Amoy Polygonscan

---

## Authorization Hierarchy

```text
Administrator
      |
      v
  Regulator
      |
      +----------------+----------------+
      |                |                |
      v                v                v
Manufacturer      Distributor        Pharmacy
```

Only the Administrator can appoint Regulators.

Only authorized Regulators can approve supply-chain participants.

---

## Pharmaceutical Lifecycle

The normal lifecycle is:

```text
Manufactured
     |
     v
 InTransit
     |
     v
AtPharmacy
     |
     v
 Dispensed
```

A Regulator can independently change a batch to:

```text
Recalled
```

Flagging records a regulatory warning without changing the lifecycle status.

---

## Smart Contract

Main contract:

```text
contracts/PharmaceuticalProvenance.sol
```

Solidity:

```text
^0.8.20
```

The final Hardhat configuration compiles the contract using Solidity 0.8.20.

---

## Core Data Model

Each pharmaceutical batch is represented by a `DrugBatch` structure containing:

```solidity
struct DrugBatch {
    string batchId;
    string drugName;
    uint256 manufactureDate;
    uint256 expirationDate;
    address manufacturer;
    address currentCustodian;
    BatchStatus status;
    string certificateHash;
    bool verified;
    bool flagged;
    string flagReason;
    bool exists;
}
```

---

## Access Control

The smart contract restricts sensitive operations using Solidity modifiers including:

```solidity
onlyAdmin
onlyRole
batchExists
onlyCurrentCustodian
```

Authorization is therefore enforced by the smart contract and not only by the frontend.

---

## Custody Rules

The valid custody route is:

```text
Manufacturer → Distributor → Pharmacy
```

The contract rejects invalid operations including:

- Manufacturer transferring directly to a Pharmacy
- Transfer by a wallet that is not the current custodian
- Transfer to an unauthorized stakeholder
- Transfer of a recalled batch
- Transfer of a dispensed batch

Custody transfers automatically change the batch status to `InTransit`.

---

## Pharmacy Status Rules

The valid manual Pharmacy transitions are:

```text
InTransit → AtPharmacy
AtPharmacy → Dispensed
```

The Pharmacy must also be the current custodian.

Invalid lifecycle transitions are rejected by the smart contract.

---

## Regulatory Controls

### Verification

An authorized Regulator can verify a valid pharmaceutical batch.

The contract prevents invalid verification such as:

- Verification of a recalled batch
- Verification of a flagged batch
- Duplicate verification

### Flagging

A Regulator can flag a suspicious batch and store a reason.

Flagging:

- sets `flagged` to `true`
- stores `flagReason`
- preserves the existing lifecycle status

### Recall

A Regulator can recall a pharmaceutical batch.

Recall:

- changes the lifecycle status to `Recalled`
- emits blockchain events
- prevents future custody transfers
- prevents new regulatory verification

---

## Blockchain Events

The contract emits:

```text
StakeholderRegistered
BatchRegistered
CustodyTransferred
BatchStatusUpdated
BatchVerified
BatchFlagged
BatchRecalled
```

These events provide an auditable history of important pharmaceutical supply-chain operations.

The frontend displays event information including:

- Event type
- Blockchain timestamp
- Block number
- Transaction hash
- Custody changes
- Lifecycle status changes
- Regulatory actions

Each displayed provenance event includes a link to the corresponding Amoy Polygonscan transaction.

---

## Event-Based Provenance History

The consumer interface retrieves actual events emitted by the deployed Polygon Amoy contract.

During development, scanning from the contract deployment block to the latest Amoy block became increasingly inefficient as the testnet continued producing blocks.

The final prototype therefore uses a lightweight registration-block index and bounded event-query windows.

Existing demonstration batches use their real registration blocks:

```text
MED-AMOY-001 → 52900784
MED-AMOY-002 → 54429600
MED-AMOY-003 → 54430750
```

For future batches registered through PharmaTrace, the registration block is automatically recorded after transaction confirmation.

The block index is used only to determine where event retrieval should begin. The provenance events, transaction hashes, timestamps, and block numbers are still retrieved from Polygon Amoy.

This reduced unnecessary historical RPC scanning while preserving real blockchain provenance.

---

## Demonstration Batches

### MED-AMOY-001

Drug:

```text
Amoxicillin 500mg
```

Purpose:

Complete successful pharmaceutical lifecycle and regulatory verification.

Result:

```text
Manufactured
→ Distributor
→ Pharmacy
→ At Pharmacy
→ Dispensed
→ Regulator Verified
```

Blockchain provenance:

```text
8 events
```

---

### MED-AMOY-002

Drug:

```text
Azithromycin 250mg
```

Purpose:

Anti-counterfeit, flagging, and recall testing.

Result:

```text
Manufactured
→ Flagged
→ Recalled
```

Flag reason:

```text
Suspicious certificate information
```

Blockchain provenance:

```text
4 events
```

---

### MED-AMOY-003

Drug:

```text
Metformin 500mg
```

Purpose:

Additional custody, lifecycle, and security testing.

Result:

```text
Manufactured
→ Distributor
→ Pharmacy
→ At Pharmacy
→ Dispensed
```

Blockchain provenance:

```text
7 events
```

---

## Automated Smart Contract Testing

The Solidity smart contract is covered by an automated Hardhat test suite located at:

```text
test/PharmaceuticalProvenance.test.ts

```

The test suite contains **24 automated tests** covering core functionality, role-based access control, lifecycle transitions, events, and representative failure conditions.

Run the test suite using:

```bash
npx hardhat test
```

Final test result:

```text
24 passing
```

Automated coverage includes:

- Administrator and Regulator authorization
- Stakeholder role registration
- Authorized batch registration
- Unauthorized batch registration rejection
- Duplicate Batch ID rejection
- Manufacture/expiration date validation
- Manufacturer → Distributor custody transfer
- Manufacturer → Pharmacy direct-transfer rejection
- Non-custodian transfer rejection
- Distributor → Pharmacy custody transfer
- Pharmacy `AtPharmacy` transition
- Pharmacy `Dispensed` transition
- Invalid lifecycle-transition rejection
- Regulatory verification
- Duplicate-verification rejection
- Regulatory flagging
- Verification of flagged batch rejection
- Regulatory recall
- Transfer of recalled batch rejection
- Verification of recalled batch rejection
- Flagging of recalled batch rejection

Together with Polygon Amoy integration testing, these tests validate both isolated smart-contract behavior and deployed end-to-end workflows.

---

## Security and Negative Testing

The deployed contract was tested against invalid and unauthorized operations.

| Test | Expected Result | Result |
|---|---|---|
| Transfer recalled batch | Rejected | PASS |
| Verify recalled batch | Rejected | PASS |
| Register duplicate Batch ID | Rejected | PASS |
| Manufacturer transfers directly to Pharmacy | Rejected | PASS |
| Wrong stakeholder performs restricted action | Rejected | PASS |
| Non-custodian attempts custody transfer | Rejected | PASS |

Observed smart-contract rejection messages included:

```text
Cannot transfer recalled or dispensed batch
Cannot verify a recalled batch
Batch already exists
Manufacturer can transfer only to Distributor
Caller does not have the required role
Caller is not the current custodian
```

These tests demonstrate that stakeholder authorization, custody restrictions, lifecycle rules, and recall protections are enforced on-chain.

---

## Gas Analysis

Gas usage was measured from successful Polygon Amoy transactions.

| Operation | Gas Used | Transaction Fee |
|---|---:|---:|
| Register Batch | 248,862 | 0.01493172 POL |
| Manufacturer → Distributor | 58,999 | 0.00353994 POL |
| Distributor → Pharmacy | 59,784 | 0.00358704 POL |
| Mark At Pharmacy | 46,614 | 0.00279684 POL |
| Mark Dispensed | 46,697 | 0.00280182 POL |
| Verify Batch | 70,054 | 0.00210162 POL |
| Flag Batch | 145,325 | 0.00871950 POL |
| Recall Batch | 51,312 | 0.00307872 POL |

### Gas Findings

`registerBatch()` was the most expensive recurring operation at:

```text
248,862 gas
```

This is expected because registration creates and stores the complete pharmaceutical batch record.

`flagBatch()` was the second most expensive measured operation at:

```text
145,325 gas
```

Flagging stores both regulatory state and a variable-length reason string.

Custody transfers required approximately:

```text
59,000 gas
```

Pharmacy lifecycle updates required approximately:

```text
46,600 gas
```

Transaction fees cannot be compared solely as a measure of smart-contract complexity because they also depend on the gas price at the time of execution.

Therefore, **Gas Used** is the primary metric used to compare operation cost.

---

## Scalability Findings

### On-Chain Storage

Creating new pharmaceutical records is more expensive than updating existing state.

A production implementation should therefore keep essential provenance state on-chain while storing large documents off-chain and recording only hashes or references on-chain.

The `certificateHash` field supports this architecture.

### Historical Event Queries

Development testing exposed an important scalability limitation.

Scanning blockchain logs from deployment to the latest block becomes increasingly expensive as chain history grows.

The prototype initially experienced:

- large `eth_getLogs` ranges
- RPC rate limiting
- slow provenance retrieval

The final implementation reduces this cost by using registration-block indexes and bounded lifecycle windows.

A production implementation should additionally consider:

- indexing `batchId` in Solidity event parameters
- a dedicated blockchain event indexer
- an event database or subgraph
- caching frequently requested provenance records

---

## Frontend

The web application uses:

- React
- Vite
- ethers.js
- MetaMask
- Polygon Amoy RPC

Main frontend structure:

```text
frontend/src/
|
|-- App.jsx
|-- App.css
|
|-- components/
|   |-- BatchVerification.jsx
|   |-- ManufacturerPanel.jsx
|   |-- RegulatorPanel.jsx
|   |-- SupplyChainPanels.jsx
|
|-- contract/
    |-- contractConfig.js
    |-- contractService.js
    |-- provenanceService.js
```

---

## Frontend Features

The application includes:

- MetaMask wallet connection
- Polygon Amoy network validation
- Administrator operations
- Regulator operations
- Manufacturer operations
- Distributor operations
- Pharmacy operations
- Public consumer verification
- Smooth navigation between stakeholder panels
- Transaction confirmation handling
- Smart-contract revert messages
- Regulatory warning display
- Recall notices
- Lifecycle visualization
- Real blockchain event history
- Amoy Polygonscan transaction links

---

## Transaction Reliability

Write transactions are signed through MetaMask.

The frontend uses bounded confirmation waiting so a slow RPC response does not leave the application indefinitely displaying:

```text
Processing...
```

If confirmation takes longer than expected, PharmaTrace reports that the transaction was submitted and displays its transaction hash so it can be independently verified.

---

## Repository Structure

```text
CSE540-Pharmaceutical-Provenance/
|
|-- contracts/
|   |-- PharmaceuticalProvenance.sol
|
|-- docs/
|   |-- architecture.png
|
|-- frontend/
|   |-- src/
|   |   |-- components/
|   |   |-- contract/
|   |   |-- App.jsx
|   |   |-- App.css
|   |
|   |-- package.json
|
|-- scripts/
|   |-- deploy.ts
|
|-- hardhat.config.ts
|-- package.json
|-- tsconfig.json
|-- README.md
```

---

## Installation

### Prerequisites

Install:

- Node.js
- npm
- Git
- MetaMask for stakeholder write transactions

### Clone the Repository

```bash
git clone https://github.com/madhurika6232/CSE540-Pharmaceutical-Provenance.git

cd CSE540-Pharmaceutical-Provenance
```

### Install Smart Contract Dependencies

```bash
npm install
```

### Compile

```bash
npx hardhat compile
```

---

## Environment Variables

Create a `.env` file in the project root.

Example:

```text
AMOY_RPC_URL=https://polygon-amoy-bor-rpc.publicnode.com
AMOY_PRIVATE_KEY=YOUR_PRIVATE_KEY
```

**Never commit `.env`, private keys, or wallet recovery phrases to GitHub.**

Environment files are excluded through `.gitignore`.

---

## Deploy to Polygon Amoy

Deployment script:

```text
scripts/deploy.ts
```

Deploy using:

```bash
npx hardhat run scripts/deploy.ts --network amoy
```

The current deployed PharmaTrace contract is:

```text
0x741cd835A8b08c32C602Dada4fdf04c339F0EE1b
```

---

## Run the Frontend

Navigate to the frontend:

```bash
cd frontend
```

Install dependencies:

```bash
npm install
```

Start Vite:

```bash
npm run dev
```

Open:

```text
http://localhost:5173
```

---

## Using PharmaTrace

### Consumer Verification

Consumers can search the existing demonstration batches:

```text
MED-AMOY-001
MED-AMOY-002
MED-AMOY-003
```

Consumer verification does not require MetaMask.

### Blockchain Transactions

Administrator, Regulator, Manufacturer, Distributor, and Pharmacy operations require:

1. MetaMask
2. Polygon Amoy Testnet
3. The appropriate authorized wallet
4. Test POL for gas

---

## Known Limitations

PharmaTrace is an academic prototype.

Current limitations include:

- simulated pharmaceutical information
- testnet-only deployment
- no production KYC or enterprise identity system
- no pharmaceutical ERP integration
- no external regulatory database integration
- certificate references are demonstrated without a complete IPFS document-management workflow
- lightweight prototype event indexing
- no production backend/indexing infrastructure
- no QR-scanning workflow

---

## Future Improvements

Potential extensions include:

- indexed `batchId` Solidity events
- production blockchain event indexer
- IPFS certificate storage
- QR-code batch verification
- GS1-compatible pharmaceutical identifiers
- ERP integration
- regulator identity verification
- automated counterfeit alerts
- richer provenance analytics
- production Polygon deployment
- upgradeable smart-contract architecture

---

## Project Status

The core PharmaTrace implementation is complete and tested on Polygon Amoy.

Completed work includes:

- Solidity smart contract
- Polygon Amoy deployment
- React web application
- ethers.js integration
- MetaMask transaction signing
- stakeholder authorization
- pharmaceutical batch registration
- custody transfers
- pharmacy lifecycle updates
- regulator verification
- suspicious-batch flagging
- recalls
- public consumer verification
- event-based provenance history
- negative/security testing
- gas analysis
- event-history scalability optimization

---

## Team Members

- Madhurika Kandukoori
- Jahnavi Krishna Kovvuri
- Anvitha Nagireddy
- Charan Kappala
- Guru Charan Alla

---

## Course

**CSE 540 — Engineering Blockchain Applications**  
**Fall B 2026**