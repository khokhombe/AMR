import axios, { AxiosInstance } from "axios";

/**
 * Integration tests for all 5 customer scenarios
 * Tests the complete workflow: batch creation → payment processing → reconciliation
 */

interface TestConfig {
  baseURL: string;
  email: string;
  password: string;
  scenario: string;
}

class ScenarioTestRunner {
  private client: AxiosInstance;
  private token: string = "";
  private baseURL: string;
  private config: TestConfig;

  constructor(config: TestConfig) {
    this.config = config;
    this.baseURL = config.baseURL;
    this.client = axios.create({
      baseURL: this.baseURL,
      validateStatus: () => true, // Don't throw on any status
    });
  }

  async login(): Promise<boolean> {
    console.log(`\n🔐 Logging in: ${this.config.email}`);
    try {
      const response = await this.client.post("/api/auth/login", {
        email: this.config.email,
        password: this.config.password,
      });

      if (response.status === 200) {
        this.token = response.data.data.token;
        this.client.defaults.headers.Authorization = `Bearer ${this.token}`;
        console.log(`✅ Login successful`);
        return true;
      } else {
        console.log(`❌ Login failed: ${response.status}`);
        return false;
      }
    } catch (error) {
      console.log(`❌ Login error: ${error}`);
      return false;
    }
  }

  async testBatchList(): Promise<boolean> {
    console.log("\n📋 Testing: List Batches");
    try {
      const response = await this.client.get("/api/batches");
      if (response.status === 200) {
        const batches = response.data.data;
        console.log(`✅ Retrieved ${batches.length} batches`);
        return batches.length > 0;
      } else {
        console.log(`❌ Failed to list batches: ${response.status}`);
        return false;
      }
    } catch (error) {
      console.log(`❌ Error: ${error}`);
      return false;
    }
  }

  async testBatchDetail(batchId: string): Promise<boolean> {
    console.log(`\n🔍 Testing: Get Batch Details (${batchId})`);
    try {
      const response = await this.client.get(`/api/batches/${batchId}`);
      if (response.status === 200) {
        const batch = response.data.data;
        console.log(`✅ Batch Details:`);
        console.log(`   Name: ${batch.name}`);
        console.log(`   Status: ${batch.status}`);
        console.log(
          `   Total: ${batch.totalCount} | Success: ${batch.successCount} | Failed: ${batch.failureCount}`,
        );
        console.log(
          `   Success Rate: ${((batch.successCount / batch.totalCount) * 100).toFixed(2)}%`,
        );
        return true;
      } else {
        console.log(`❌ Failed to get batch: ${response.status}`);
        return false;
      }
    } catch (error) {
      console.log(`❌ Error: ${error}`);
      return false;
    }
  }

  async testPaymentsList(batchId: string): Promise<boolean> {
    console.log(`\n💳 Testing: List Payments for Batch`);
    try {
      const response = await this.client.get(`/api/payments/batch/${batchId}`);
      if (response.status === 200) {
        const payments = response.data.data;
        console.log(`✅ Retrieved ${payments.length} payments`);

        // Analyze payment status distribution
        const statusCount = payments.reduce((acc: any, p: any) => {
          acc[p.status] = (acc[p.status] || 0) + 1;
          return acc;
        }, {});

        console.log(`   Status Distribution:`);
        for (const [status, count] of Object.entries(statusCount)) {
          console.log(`     - ${status}: ${count}`);
        }
        return true;
      } else {
        console.log(`❌ Failed to list payments: ${response.status}`);
        return false;
      }
    } catch (error) {
      console.log(`❌ Error: ${error}`);
      return false;
    }
  }

  async testReconciliation(batchId: string): Promise<boolean> {
    console.log(`\n⚖️  Testing: Get Reconciliation for Batch`);
    try {
      const response = await this.client.get(
        `/api/reconciliation/batch/${batchId}`,
      );
      if (response.status === 200) {
        const reconciliation = response.data.data;
        console.log(`✅ Retrieved reconciliation data:`);
        console.log(`   Matched: ${reconciliation.matched || 0}`);
        console.log(`   Discrepancies: ${reconciliation.discrepancies || 0}`);
        console.log(`   Unmatched: ${reconciliation.unmatched || 0}`);
        return true;
      } else {
        console.log(`❌ Failed to get reconciliation: ${response.status}`);
        return false;
      }
    } catch (error) {
      console.log(`❌ Error: ${error}`);
      return false;
    }
  }

  async testDiscrepancies(): Promise<boolean> {
    console.log(`\n🚨 Testing: List All Discrepancies`);
    try {
      const response = await this.client.get(
        "/api/reconciliation/discrepancies",
      );
      if (response.status === 200) {
        const discrepancies = response.data.data;
        console.log(`✅ Retrieved ${discrepancies.length} discrepancies`);

        if (discrepancies.length > 0) {
          const sample = discrepancies[0];
          console.log(`   Sample Discrepancy:`);
          console.log(`     Phone: ${sample.batchItem?.phoneNumber}`);
          console.log(`     Intended: ${sample.intendedAmount}`);
          console.log(`     Actual: ${sample.actualAmount}`);
          console.log(
            `     Difference: ${sample.actualAmount - sample.intendedAmount}`,
          );
        }
        return true;
      } else {
        console.log(`❌ Failed to list discrepancies: ${response.status}`);
        return false;
      }
    } catch (error) {
      console.log(`❌ Error: ${error}`);
      return false;
    }
  }

  async testGetProfile(): Promise<boolean> {
    console.log(`\n👤 Testing: Get User Profile`);
    try {
      const response = await this.client.get("/api/auth/me");
      if (response.status === 200) {
        const user = response.data.data.user;
        console.log(`✅ Profile Retrieved:`);
        console.log(`   Name: ${user.firstName} ${user.lastName}`);
        console.log(`   Email: ${user.email}`);
        console.log(`   Role: ${user.role}`);
        return true;
      } else {
        console.log(`❌ Failed to get profile: ${response.status}`);
        return false;
      }
    } catch (error) {
      console.log(`❌ Error: ${error}`);
      return false;
    }
  }

  async runFullTest(): Promise<void> {
    console.log(`\n${"═".repeat(60)}`);
    console.log(`🧪 RUNNING TEST SUITE: ${this.config.scenario}`);
    console.log(`${"═".repeat(60)}`);

    const results = [];

    // Login
    results.push({
      test: "Login",
      passed: await this.login(),
    });

    if (!results[0].passed) {
      console.log("\n❌ Cannot continue without authentication");
      return;
    }

    // Get profile
    results.push({
      test: "Get Profile",
      passed: await this.testGetProfile(),
    });

    // List batches
    results.push({
      test: "List Batches",
      passed: await this.testBatchList(),
    });

    // Get first batch details
    try {
      const batchResponse = await this.client.get("/api/batches?take=1");
      if (batchResponse.status === 200 && batchResponse.data.data.length > 0) {
        const batchId = batchResponse.data.data[0].id;

        results.push({
          test: "Get Batch Details",
          passed: await this.testBatchDetail(batchId),
        });

        results.push({
          test: "List Batch Payments",
          passed: await this.testPaymentsList(batchId),
        });

        results.push({
          test: "Get Batch Reconciliation",
          passed: await this.testReconciliation(batchId),
        });
      }
    } catch (error) {
      console.log(`\nError getting batch details: ${error}`);
    }

    // List discrepancies
    results.push({
      test: "List Discrepancies",
      passed: await this.testDiscrepancies(),
    });

    // Print results
    console.log(`\n${"═".repeat(60)}`);
    console.log(`📊 TEST RESULTS: ${this.config.scenario}`);
    console.log(`${"═".repeat(60)}`);

    let passed = 0;
    let failed = 0;

    for (const result of results) {
      const status = result.passed ? "✅" : "❌";
      console.log(`${status} ${result.test}`);
      if (result.passed) passed++;
      else failed++;
    }

    console.log(`${"─".repeat(60)}`);
    console.log(
      `Total: ${results.length} | Passed: ${passed} | Failed: ${failed}`,
    );
    console.log(
      `Success Rate: ${((passed / results.length) * 100).toFixed(0)}%\n`,
    );
  }
}

/**
 * Main execution
 */
async function runAllScenarios() {
  const baseURL = "http://localhost:3000";

  const scenarios: TestConfig[] = [
    {
      baseURL,
      email: "admin@worldhope.mw",
      password: "Password123!",
      scenario: "1️⃣  NGO (World Hope) - 5,000 beneficiaries",
    },
    {
      baseURL,
      email: "admin@malawimfi.mw",
      password: "Password123!",
      scenario: "2️⃣  MFI (Malawi Microfinance) - 2,000 savers",
    },
    {
      baseURL,
      email: "admin@mnu.mw",
      password: "Password123!",
      scenario: "3️⃣  University (MNU) - 1,200 scholarships",
    },
    {
      baseURL,
      email: "admin@dswd.gov.mw",
      password: "Password123!",
      scenario: "4️⃣  Government (DSWD) - 50,000 beneficiaries",
    },
    {
      baseURL,
      email: "admin@agritrade.mw",
      password: "Password123!",
      scenario: "5️⃣  AgriTrade (Farmer Payments) - 1,000 farmers",
    },
  ];

  console.log("\n╔══════════════════════════════════════════════════════════╗");
  console.log("║     AMR INTEGRATION TESTS - ALL 5 SCENARIOS             ║");
  console.log("╚══════════════════════════════════════════════════════════╝");

  for (const config of scenarios) {
    const runner = new ScenarioTestRunner(config);
    await runner.runFullTest();
  }

  console.log("\n╔══════════════════════════════════════════════════════════╗");
  console.log("║              ALL TESTS COMPLETED                         ║");
  console.log("╚══════════════════════════════════════════════════════════╝\n");
}

runAllScenarios().catch((error) => {
  console.error("Test suite error:", error);
  process.exit(1);
});
