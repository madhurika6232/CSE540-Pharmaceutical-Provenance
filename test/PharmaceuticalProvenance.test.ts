import { expect } from "chai";
import { network } from "hardhat";

const { ethers } =
  await network.connect();

describe("PharmaceuticalProvenance", function () {
  const BATCH_ID = "TEST-BATCH-001";
  const DRUG_NAME = "Test Drug 500mg";
  const MANUFACTURE_DATE = 1764547200;
  const EXPIRATION_DATE = 1827619200;
  const CERTIFICATE_HASH = "QmTestCertificate001";

  async function deployFixture() {
    const [
      admin,
      regulator,
      manufacturer,
      distributor,
      pharmacy,
      unauthorized,
      secondPharmacy,
    ] = await ethers.getSigners();

    const Factory =
      await ethers.getContractFactory(
        "PharmaceuticalProvenance"
      );

    const contract =
      await Factory.deploy();

    await contract.waitForDeployment();

    return {
      contract,
      admin,
      regulator,
      manufacturer,
      distributor,
      pharmacy,
      unauthorized,
      secondPharmacy,
    };
  }

  async function setupStakeholders() {
    const fixture =
      await deployFixture();

    const {
      contract,
      admin,
      regulator,
      manufacturer,
      distributor,
      pharmacy,
    } = fixture;

    await contract
      .connect(admin)
      .registerRegulator(
        regulator.address
      );

    await contract
      .connect(regulator)
      .registerStakeholder(
        manufacturer.address,
        1
      );

    await contract
      .connect(regulator)
      .registerStakeholder(
        distributor.address,
        2
      );

    await contract
      .connect(regulator)
      .registerStakeholder(
        pharmacy.address,
        3
      );

    return fixture;
  }

  async function registerTestBatch(
    contract: any,
    manufacturer: any,
    batchId = BATCH_ID
  ) {
    await contract
      .connect(manufacturer)
      .registerBatch(
        batchId,
        DRUG_NAME,
        MANUFACTURE_DATE,
        EXPIRATION_DATE,
        CERTIFICATE_HASH
      );
  }

  // =========================================================
  // DEPLOYMENT AND ROLE MANAGEMENT
  // =========================================================

  describe("Deployment and role management", function () {
    it(
      "sets the deployer as administrator",
      async function () {
        const {
          contract,
          admin,
        } =
          await deployFixture();

        expect(
          await contract.admin()
        ).to.equal(
          admin.address
        );
      }
    );

    it(
      "allows admin to appoint a regulator",
      async function () {
        const {
          contract,
          admin,
          regulator,
        } =
          await deployFixture();

        await expect(
          contract
            .connect(admin)
            .registerRegulator(
              regulator.address
            )
        )
          .to.emit(
            contract,
            "StakeholderRegistered"
          )
          .withArgs(
            regulator.address,
            4
          );

        expect(
          await contract.roles(
            regulator.address
          )
        ).to.equal(4);
      }
    );

    it(
      "rejects regulator appointment by a non-admin",
      async function () {
        const {
          contract,
          regulator,
          unauthorized,
        } =
          await deployFixture();

        await expect(
          contract
            .connect(unauthorized)
            .registerRegulator(
              regulator.address
            )
        ).to.be.revertedWith(
          "Only admin can perform this action"
        );
      }
    );

    it(
      "allows regulator to approve supply-chain stakeholders",
      async function () {
        const {
          contract,
          regulator,
          manufacturer,
          distributor,
          pharmacy,
        } =
          await setupStakeholders();

        expect(
          await contract.roles(
            manufacturer.address
          )
        ).to.equal(1);

        expect(
          await contract.roles(
            distributor.address
          )
        ).to.equal(2);

        expect(
          await contract.roles(
            pharmacy.address
          )
        ).to.equal(3);

        expect(
          await contract.roles(
            regulator.address
          )
        ).to.equal(4);
      }
    );

    it(
      "rejects stakeholder registration by unauthorized wallet",
      async function () {
        const {
          contract,
          unauthorized,
          secondPharmacy,
        } =
          await deployFixture();

        await expect(
          contract
            .connect(unauthorized)
            .registerStakeholder(
              secondPharmacy.address,
              3
            )
        ).to.be.revertedWith(
          "Caller does not have the required role"
        );
      }
    );
  });

  // =========================================================
  // BATCH REGISTRATION
  // =========================================================

  describe("Batch registration", function () {
    it(
      "allows an authorized manufacturer to register a batch",
      async function () {
        const {
          contract,
          manufacturer,
        } =
          await setupStakeholders();

        await expect(
          contract
            .connect(manufacturer)
            .registerBatch(
              BATCH_ID,
              DRUG_NAME,
              MANUFACTURE_DATE,
              EXPIRATION_DATE,
              CERTIFICATE_HASH
            )
        )
          .to.emit(
            contract,
            "BatchRegistered"
          )
          .withArgs(
            BATCH_ID,
            manufacturer.address
          );

        const batch =
          await contract.getBatch(
            BATCH_ID
          );

        expect(
          batch.batchId
        ).to.equal(BATCH_ID);

        expect(
          batch.drugName
        ).to.equal(DRUG_NAME);

        expect(
          batch.manufacturer
        ).to.equal(
          manufacturer.address
        );

        expect(
          batch.currentCustodian
        ).to.equal(
          manufacturer.address
        );

        expect(
          batch.status
        ).to.equal(0);

        expect(
          batch.verified
        ).to.equal(false);

        expect(
          batch.flagged
        ).to.equal(false);
      }
    );

    it(
      "rejects batch registration from a wallet without Manufacturer role",
      async function () {
        const {
          contract,
          unauthorized,
        } =
          await setupStakeholders();

        await expect(
          contract
            .connect(unauthorized)
            .registerBatch(
              BATCH_ID,
              DRUG_NAME,
              MANUFACTURE_DATE,
              EXPIRATION_DATE,
              CERTIFICATE_HASH
            )
        ).to.be.revertedWith(
          "Caller does not have the required role"
        );
      }
    );

    it(
      "rejects duplicate batch IDs",
      async function () {
        const {
          contract,
          manufacturer,
        } =
          await setupStakeholders();

        await registerTestBatch(
          contract,
          manufacturer
        );

        await expect(
          contract
            .connect(manufacturer)
            .registerBatch(
              BATCH_ID,
              DRUG_NAME,
              MANUFACTURE_DATE,
              EXPIRATION_DATE,
              CERTIFICATE_HASH
            )
        ).to.be.revertedWith(
          "Batch already exists"
        );
      }
    );

    it(
      "rejects expiration date before manufacture date",
      async function () {
        const {
          contract,
          manufacturer,
        } =
          await setupStakeholders();

        await expect(
          contract
            .connect(manufacturer)
            .registerBatch(
              BATCH_ID,
              DRUG_NAME,
              EXPIRATION_DATE,
              MANUFACTURE_DATE,
              CERTIFICATE_HASH
            )
        ).to.be.revertedWith(
          "Expiration must be after manufacture date"
        );
      }
    );
  });

  // =========================================================
  // CUSTODY TRANSFER
  // =========================================================

  describe("Custody transfer", function () {
    it(
      "transfers custody from Manufacturer to Distributor",
      async function () {
        const {
          contract,
          manufacturer,
          distributor,
        } =
          await setupStakeholders();

        await registerTestBatch(
          contract,
          manufacturer
        );

        await expect(
          contract
            .connect(manufacturer)
            .transferCustody(
              BATCH_ID,
              distributor.address
            )
        )
          .to.emit(
            contract,
            "CustodyTransferred"
          )
          .withArgs(
            BATCH_ID,
            manufacturer.address,
            distributor.address
          );

        const batch =
          await contract.getBatch(
            BATCH_ID
          );

        expect(
          batch.currentCustodian
        ).to.equal(
          distributor.address
        );

        expect(
          batch.status
        ).to.equal(1);
      }
    );

    it(
      "rejects Manufacturer to Pharmacy direct transfer",
      async function () {
        const {
          contract,
          manufacturer,
          pharmacy,
        } =
          await setupStakeholders();

        await registerTestBatch(
          contract,
          manufacturer
        );

        await expect(
          contract
            .connect(manufacturer)
            .transferCustody(
              BATCH_ID,
              pharmacy.address
            )
        ).to.be.revertedWith(
          "Manufacturer can transfer only to Distributor"
        );
      }
    );

    it(
      "rejects transfer by a wallet that is not current custodian",
      async function () {
        const {
          contract,
          manufacturer,
          distributor,
          unauthorized,
        } =
          await setupStakeholders();

        await registerTestBatch(
          contract,
          manufacturer
        );

        await expect(
          contract
            .connect(unauthorized)
            .transferCustody(
              BATCH_ID,
              distributor.address
            )
        ).to.be.revertedWith(
          "Caller is not the current custodian"
        );
      }
    );

    it(
      "transfers custody from Distributor to Pharmacy",
      async function () {
        const {
          contract,
          manufacturer,
          distributor,
          pharmacy,
        } =
          await setupStakeholders();

        await registerTestBatch(
          contract,
          manufacturer
        );

        await contract
          .connect(manufacturer)
          .transferCustody(
            BATCH_ID,
            distributor.address
          );

        await expect(
          contract
            .connect(distributor)
            .transferCustody(
              BATCH_ID,
              pharmacy.address
            )
        )
          .to.emit(
            contract,
            "CustodyTransferred"
          )
          .withArgs(
            BATCH_ID,
            distributor.address,
            pharmacy.address
          );

        const batch =
          await contract.getBatch(
            BATCH_ID
          );

        expect(
          batch.currentCustodian
        ).to.equal(
          pharmacy.address
        );

        expect(
          batch.status
        ).to.equal(1);
      }
    );
  });

  // =========================================================
  // PHARMACY LIFECYCLE
  // =========================================================

  describe("Pharmacy lifecycle", function () {
    async function setupAtPharmacyCustody() {
      const fixture =
        await setupStakeholders();

      const {
        contract,
        manufacturer,
        distributor,
        pharmacy,
      } = fixture;

      await registerTestBatch(
        contract,
        manufacturer
      );

      await contract
        .connect(manufacturer)
        .transferCustody(
          BATCH_ID,
          distributor.address
        );

      await contract
        .connect(distributor)
        .transferCustody(
          BATCH_ID,
          pharmacy.address
        );

      return fixture;
    }

    it(
      "allows Pharmacy to mark batch At Pharmacy",
      async function () {
        const {
          contract,
          pharmacy,
        } =
          await setupAtPharmacyCustody();

        await expect(
          contract
            .connect(pharmacy)
            .updateBatchStatus(
              BATCH_ID,
              2
            )
        )
          .to.emit(
            contract,
            "BatchStatusUpdated"
          )
          .withArgs(
            BATCH_ID,
            2
          );

        const batch =
          await contract.getBatch(
            BATCH_ID
          );

        expect(
          batch.status
        ).to.equal(2);
      }
    );

    it(
      "allows Pharmacy to mark batch Dispensed",
      async function () {
        const {
          contract,
          pharmacy,
        } =
          await setupAtPharmacyCustody();

        await contract
          .connect(pharmacy)
          .updateBatchStatus(
            BATCH_ID,
            2
          );

        await expect(
          contract
            .connect(pharmacy)
            .updateBatchStatus(
              BATCH_ID,
              3
            )
        )
          .to.emit(
            contract,
            "BatchStatusUpdated"
          )
          .withArgs(
            BATCH_ID,
            3
          );

        const batch =
          await contract.getBatch(
            BATCH_ID
          );

        expect(
          batch.status
        ).to.equal(3);
      }
    );

    it(
      "rejects skipping directly from In Transit to Dispensed",
      async function () {
        const {
          contract,
          pharmacy,
        } =
          await setupAtPharmacyCustody();

        await expect(
          contract
            .connect(pharmacy)
            .updateBatchStatus(
              BATCH_ID,
              3
            )
        ).to.be.revertedWith(
          "Invalid batch status transition"
        );
      }
    );
  });

  // =========================================================
  // REGULATORY VERIFICATION
  // =========================================================

  describe("Regulatory verification", function () {
    it(
      "allows Regulator to verify a valid batch",
      async function () {
        const {
          contract,
          regulator,
          manufacturer,
        } =
          await setupStakeholders();

        await registerTestBatch(
          contract,
          manufacturer
        );

        await expect(
          contract
            .connect(regulator)
            .verifyBatch(
              BATCH_ID
            )
        )
          .to.emit(
            contract,
            "BatchVerified"
          )
          .withArgs(
            BATCH_ID,
            regulator.address
          );

        expect(
          await contract
            .isBatchVerified(
              BATCH_ID
            )
        ).to.equal(true);
      }
    );

    it(
      "rejects duplicate verification",
      async function () {
        const {
          contract,
          regulator,
          manufacturer,
        } =
          await setupStakeholders();

        await registerTestBatch(
          contract,
          manufacturer
        );

        await contract
          .connect(regulator)
          .verifyBatch(
            BATCH_ID
          );

        await expect(
          contract
            .connect(regulator)
            .verifyBatch(
              BATCH_ID
            )
        ).to.be.revertedWith(
          "Batch already verified"
        );
      }
    );
  });

  // =========================================================
  // FLAGGING
  // =========================================================

  describe("Regulatory flagging", function () {
    it(
      "allows Regulator to flag a suspicious batch",
      async function () {
        const {
          contract,
          regulator,
          manufacturer,
        } =
          await setupStakeholders();

        await registerTestBatch(
          contract,
          manufacturer
        );

        const reason =
          "Suspicious certificate information";

        await expect(
          contract
            .connect(regulator)
            .flagBatch(
              BATCH_ID,
              reason
            )
        )
          .to.emit(
            contract,
            "BatchFlagged"
          )
          .withArgs(
            BATCH_ID,
            regulator.address,
            reason
          );

        const batch =
          await contract.getBatch(
            BATCH_ID
          );

        expect(
          batch.flagged
        ).to.equal(true);

        expect(
          batch.flagReason
        ).to.equal(reason);

        expect(
          batch.status
        ).to.equal(0);
      }
    );

    it(
      "rejects verification of a flagged batch",
      async function () {
        const {
          contract,
          regulator,
          manufacturer,
        } =
          await setupStakeholders();

        await registerTestBatch(
          contract,
          manufacturer
        );

        await contract
          .connect(regulator)
          .flagBatch(
            BATCH_ID,
            "Suspicious certificate"
          );

        await expect(
          contract
            .connect(regulator)
            .verifyBatch(
              BATCH_ID
            )
        ).to.be.revertedWith(
          "Cannot verify a flagged batch"
        );
      }
    );
  });

  // =========================================================
  // RECALL
  // =========================================================

  describe("Recall protection", function () {
    it(
      "allows Regulator to recall a batch",
      async function () {
        const {
          contract,
          regulator,
          manufacturer,
        } =
          await setupStakeholders();

        await registerTestBatch(
          contract,
          manufacturer
        );

        const reason =
          "Product safety concern";

        await expect(
          contract
            .connect(regulator)
            .recallBatch(
              BATCH_ID,
              reason
            )
        )
          .to.emit(
            contract,
            "BatchRecalled"
          )
          .withArgs(
            BATCH_ID,
            regulator.address,
            reason
          );

        const batch =
          await contract.getBatch(
            BATCH_ID
          );

        expect(
          batch.status
        ).to.equal(4);
      }
    );

    it(
      "rejects transfer of a recalled batch",
      async function () {
        const {
          contract,
          regulator,
          manufacturer,
          distributor,
        } =
          await setupStakeholders();

        await registerTestBatch(
          contract,
          manufacturer
        );

        await contract
          .connect(regulator)
          .recallBatch(
            BATCH_ID,
            "Safety recall"
          );

        await expect(
          contract
            .connect(manufacturer)
            .transferCustody(
              BATCH_ID,
              distributor.address
            )
        ).to.be.revertedWith(
          "Cannot transfer recalled or dispensed batch"
        );
      }
    );

    it(
      "rejects verification of a recalled batch",
      async function () {
        const {
          contract,
          regulator,
          manufacturer,
        } =
          await setupStakeholders();

        await registerTestBatch(
          contract,
          manufacturer
        );

        await contract
          .connect(regulator)
          .recallBatch(
            BATCH_ID,
            "Safety recall"
          );

        await expect(
          contract
            .connect(regulator)
            .verifyBatch(
              BATCH_ID
            )
        ).to.be.revertedWith(
          "Cannot verify a recalled batch"
        );
      }
    );

    it(
      "rejects flagging of a recalled batch",
      async function () {
        const {
          contract,
          regulator,
          manufacturer,
        } =
          await setupStakeholders();

        await registerTestBatch(
          contract,
          manufacturer
        );

        await contract
          .connect(regulator)
          .recallBatch(
            BATCH_ID,
            "Safety recall"
          );

        await expect(
          contract
            .connect(regulator)
            .flagBatch(
              BATCH_ID,
              "Suspicious"
            )
        ).to.be.revertedWith(
          "Cannot flag a recalled batch"
        );
      }
    );
  });
});