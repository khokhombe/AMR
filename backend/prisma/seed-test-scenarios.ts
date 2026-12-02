import prisma from "@/config/db";
import bcrypt from "bcrypt";

async function getOrCreateUser(
  email: string,
  firstName: string,
  lastName: string,
  role: "ADMIN" | "FINANCE" | "VIEWER",
) {
  let user = await prisma.user.findUnique({ where: { email } });
  if (!user) {
    user = await prisma.user.create({
      data: {
        email,
        password: await bcrypt.hash("Password123!", 10),
        firstName,
        lastName,
        role,
      },
    });
  }
  return user;
}

async function seedTestScenarios() {
  console.log("🌱 Starting test scenario seed...\n");

  try {
    // NGO (World Hope) - 5,000 beneficiaries
    console.log("📦 Seeding Scenario 1: International NGO (World Hope)");
    const ngoAdmin = await getOrCreateUser(
      "admin@worldhope.mw",
      "Sarah",
      "Johnson",
      "ADMIN",
    );

    let ngoBatch = await prisma.batch.findFirst({
      where: { createdBy: ngoAdmin.id, name: { contains: "Region A" } },
    });

    if (!ngoBatch) {
      ngoBatch = await prisma.batch.create({
        data: {
          name: "Region A - Week 1 Emergency Cash Transfer",
          description: "Emergency cash transfer to 5000 beneficiaries",
          status: "COMPLETED",
          fileName: "region_a_week1.csv",
          fileSize: 95000,
          totalCount: 5000,
          successCount: 4950,
          failureCount: 50,
          createdBy: ngoAdmin.id,
          processedAt: new Date(),
        },
      });

      const items = [];
      for (let i = 1; i <= 5000; i++) {
        items.push({
          batchId: ngoBatch.id,
          phoneNumber: `26599${String(i).padStart(7, "0")}`,
          amount: 25000,
          reference: `HOP-${String(i).padStart(6, "0")}`,
          status: i <= 4950 ? "CONFIRMED" : i <= 4997 ? "FAILED" : "RECONCILED",
        });
      }
      await prisma.batchItem.createMany({ data: items });

      const batchItems = await prisma.batchItem.findMany({
        where: { batchId: ngoBatch.id },
      });

      for (let i = 0; i < batchItems.length; i++) {
        const item = batchItems[i];
        if (item.status !== "FAILED") {
          await prisma.payment.create({
            data: {
              batchId: ngoBatch.id,
              batchItemId: item.id,
              phoneNumber: item.phoneNumber,
              amount: item.amount,
              transactionId: `ATL-20260117-${String(i + 1).padStart(6, "0")}`,
              status: item.status === "CONFIRMED" ? "CONFIRMED" : "RECONCILED",
              sentAt: new Date(Date.now() - 86400000),
              confirmedAt: new Date(Date.now() - 85800000),
            },
          });
        }
      }

      for (let i = 4951; i <= 4997; i++) {
        const item = batchItems[i];
        const amount = i <= 4970 ? 12500 : i <= 4983 ? 0 : 18750;
        await prisma.reconciliation.create({
          data: {
            batchId: ngoBatch.id,
            batchItemId: item.id,
            intendedAmount: item.amount,
            actualAmount: amount,
            status: "DISCREPANCY",
            notes: amount === 0 ? "Failed" : `Mismatch: ${amount}`,
          },
        });
      }
      console.log("✅ NGO: 5,000 payments created\n");
    }

    // MFI - 2,000 tiered dividends
    console.log("🏦 Seeding Scenario 2: Microfinance Institution");
    const mfiAdmin = await getOrCreateUser(
      "admin@malawimfi.mw",
      "Joseph",
      "Kainja",
      "ADMIN",
    );

    let mfiBatch = await prisma.batch.findFirst({
      where: { createdBy: mfiAdmin.id, name: { contains: "Dividend" } },
    });

    if (!mfiBatch) {
      mfiBatch = await prisma.batch.create({
        data: {
          name: "Q4 Dividend Payout",
          description: "Quarterly profit distribution",
          status: "COMPLETED",
          fileName: "q4_dividend.csv",
          fileSize: 45000,
          totalCount: 2000,
          successCount: 1985,
          failureCount: 15,
          createdBy: mfiAdmin.id,
          processedAt: new Date(),
        },
      });

      const items = [];
      for (let i = 1; i <= 100; i++)
        items.push({
          batchId: mfiBatch.id,
          phoneNumber: `26599100${String(i).padStart(4, "0")}`,
          amount: 50000,
          reference: `DIV-G-${String(i).padStart(5, "0")}`,
          status: i <= 95 ? "CONFIRMED" : "FAILED",
        });
      for (let i = 1; i <= 300; i++)
        items.push({
          batchId: mfiBatch.id,
          phoneNumber: `26599200${String(i).padStart(4, "0")}`,
          amount: 25000,
          reference: `DIV-S-${String(i).padStart(5, "0")}`,
          status: i <= 295 ? "CONFIRMED" : "FAILED",
        });
      for (let i = 1; i <= 1600; i++)
        items.push({
          batchId: mfiBatch.id,
          phoneNumber: `26599300${String(i).padStart(5, "0")}`,
          amount: 10000,
          reference: `DIV-B-${String(i).padStart(5, "0")}`,
          status: i <= 1590 ? "CONFIRMED" : "FAILED",
        });

      await prisma.batchItem.createMany({ data: items });

      const batchItems = await prisma.batchItem.findMany({
        where: { batchId: mfiBatch.id },
      });

      for (let i = 0; i < batchItems.length; i++) {
        const item = batchItems[i];
        if (item.status === "CONFIRMED") {
          await prisma.payment.create({
            data: {
              batchId: mfiBatch.id,
              batchItemId: item.id,
              phoneNumber: item.phoneNumber,
              amount: item.amount,
              transactionId: `ATL-20260117-MFI-${String(i + 1).padStart(6, "0")}`,
              status: "CONFIRMED",
              sentAt: new Date(Date.now() - 172800000),
              confirmedAt: new Date(Date.now() - 172200000),
            },
          });
        }
      }
      console.log("✅ MFI: 2,000 payments created\n");
    }

    // University - 1,200 scholarships
    console.log("🎓 Seeding Scenario 3: University Scholarship Program");
    const univAdmin = await getOrCreateUser(
      "admin@mnu.mw",
      "Professor",
      "Phiri",
      "ADMIN",
    );

    let univBatch = await prisma.batch.findFirst({
      where: { createdBy: univAdmin.id, name: { contains: "Scholarship" } },
    });

    if (!univBatch) {
      univBatch = await prisma.batch.create({
        data: {
          name: "January Scholarship Distribution",
          description: "Monthly scholarship across 8 programs",
          status: "COMPLETED",
          fileName: "jan_scholarships.csv",
          fileSize: 35000,
          totalCount: 1200,
          successCount: 1198,
          failureCount: 2,
          createdBy: univAdmin.id,
          processedAt: new Date(),
        },
      });

      const programs = [
        { name: "Engineering", count: 200, amount: 150000 },
        { name: "Medicine", count: 100, amount: 200000 },
        { name: "Science", count: 250, amount: 100000 },
        { name: "Business", count: 300, amount: 80000 },
        { name: "Arts", count: 200, amount: 70000 },
        { name: "Law", count: 50, amount: 120000 },
        { name: "Education", count: 80, amount: 75000 },
        { name: "Agriculture", count: 20, amount: 90000 },
      ];

      const items = [];
      let id = 1;
      for (const prog of programs) {
        for (let i = 1; i <= prog.count; i++) {
          items.push({
            batchId: univBatch.id,
            phoneNumber: `26599${String(5000 + id).padStart(7, "0")}`,
            amount: prog.amount,
            reference: `SCHOL-${prog.name.substring(0, 3)}-${String(i).padStart(4, "0")}`,
            status: id <= 1198 ? "CONFIRMED" : "FAILED",
          });
          id++;
        }
      }

      await prisma.batchItem.createMany({ data: items });

      const batchItems = await prisma.batchItem.findMany({
        where: { batchId: univBatch.id },
      });

      for (let i = 0; i < batchItems.length; i++) {
        const item = batchItems[i];
        if (item.status === "CONFIRMED") {
          await prisma.payment.create({
            data: {
              batchId: univBatch.id,
              batchItemId: item.id,
              phoneNumber: item.phoneNumber,
              amount: item.amount,
              transactionId: `ATL-20260117-UNIV-${String(i + 1).padStart(6, "0")}`,
              status: "CONFIRMED",
              sentAt: new Date(Date.now() - 259200000),
              confirmedAt: new Date(Date.now() - 258600000),
            },
          });
        }
      }
      console.log("✅ University: 1,200 payments created\n");
    }

    // Government - 50,000 beneficiaries
    console.log("🏛️ Seeding Scenario 4: Government Social Program");
    const govAdmin = await getOrCreateUser(
      "admin@dswd.gov.mw",
      "Minister",
      "Mphonde",
      "ADMIN",
    );

    let govBatch = await prisma.batch.findFirst({
      where: { createdBy: govAdmin.id, name: { contains: "National" } },
    });

    if (!govBatch) {
      govBatch = await prisma.batch.create({
        data: {
          name: "Q1 2026 National Cash Transfer Distribution",
          description: "Social welfare across 28 districts",
          status: "COMPLETED",
          fileName: "q1_national.csv",
          fileSize: 950000,
          totalCount: 50000,
          successCount: 49725,
          failureCount: 275,
          createdBy: govAdmin.id,
          processedAt: new Date(),
        },
      });

      const items = [];
      const districtBatch = Math.ceil(50000 / 28);

      for (let d = 1; d <= 28; d++) {
        const count = d === 28 ? 50000 - 27 * districtBatch : districtBatch;
        for (let i = 1; i <= count; i++) {
          const idx = (d - 1) * districtBatch + i;
          items.push({
            batchId: govBatch.id,
            phoneNumber: `26599${String(7000 + idx).padStart(7, "0")}`,
            amount: 50000,
            reference: `SWELFARE-D${String(d).padStart(2, "0")}-${String(i).padStart(5, "0")}`,
            status: idx <= 49725 ? "CONFIRMED" : "FAILED",
          });
        }
      }

      await prisma.batchItem.createMany({ data: items });

      const batchItems = await prisma.batchItem.findMany({
        where: { batchId: govBatch.id },
      });

      for (let i = 0; i < batchItems.length; i++) {
        const item = batchItems[i];
        if (item.status === "CONFIRMED") {
          await prisma.payment.create({
            data: {
              batchId: govBatch.id,
              batchItemId: item.id,
              phoneNumber: item.phoneNumber,
              amount: item.amount,
              transactionId: `ATL-20260117-GOV-${String(i + 1).padStart(7, "0")}`,
              status: "CONFIRMED",
              sentAt: new Date(Date.now() - 345600000),
              confirmedAt: new Date(Date.now() - 345000000),
            },
          });
        }
      }
      console.log("✅ Government: 50,000 payments created\n");
    }

    // AgriTrade - 1,000 farmers
    console.log("🌾 Seeding Scenario 5: AgriTrade Farmer Payments");
    const agriAdmin = await getOrCreateUser(
      "admin@agritrade.mw",
      "John",
      "Banda",
      "ADMIN",
    );

    let agriBatch = await prisma.batch.findFirst({
      where: { createdBy: agriAdmin.id, name: { contains: "Weekly" } },
    });

    if (!agriBatch) {
      agriBatch = await prisma.batch.create({
        data: {
          name: "Weekly Farmer Payments - January 17",
          description: "Agricultural produce payments",
          status: "COMPLETED",
          fileName: "weekly_farmers.csv",
          fileSize: 25000,
          totalCount: 1000,
          successCount: 990,
          failureCount: 10,
          createdBy: agriAdmin.id,
          processedAt: new Date(),
        },
      });

      const crops = [
        { name: "Tomatoes", count: 200, amount: 15000 },
        { name: "Maize", count: 350, amount: 20000 },
        { name: "Beans", count: 150, amount: 25000 },
        { name: "Vegetables", count: 200, amount: 12000 },
        { name: "Fruits", count: 100, amount: 18000 },
      ];

      const items = [];
      let id = 1;
      for (const crop of crops) {
        for (let i = 1; i <= crop.count; i++) {
          items.push({
            batchId: agriBatch.id,
            phoneNumber: `26599${String(9000 + id).padStart(7, "0")}`,
            amount: crop.amount,
            reference: `FARM-${crop.name.substring(0, 3)}-${String(i).padStart(4, "0")}`,
            status: id <= 990 ? "CONFIRMED" : "FAILED",
          });
          id++;
        }
      }

      await prisma.batchItem.createMany({ data: items });

      const batchItems = await prisma.batchItem.findMany({
        where: { batchId: agriBatch.id },
      });

      for (let i = 0; i < batchItems.length; i++) {
        const item = batchItems[i];
        if (item.status === "CONFIRMED") {
          await prisma.payment.create({
            data: {
              batchId: agriBatch.id,
              batchItemId: item.id,
              phoneNumber: item.phoneNumber,
              amount: item.amount,
              transactionId: `ATL-20260117-AGRI-${String(i + 1).padStart(6, "0")}`,
              status: "CONFIRMED",
              sentAt: new Date(Date.now() - 432000000),
              confirmedAt: new Date(Date.now() - 431400000),
            },
          });
        }
      }
      console.log("✅ AgriTrade: 1,000 payments created\n");
    }

    console.log(
      "═══════════════════════════════════════════════════════════════",
    );
    console.log("🌱 SEED COMPLETE - TEST DATA READY");
    console.log(
      "═══════════════════════════════════════════════════════════════\n",
    );
    console.log("📊 Test Accounts:");
    console.log("  NGO:        admin@worldhope.mw");
    console.log("  MFI:        admin@malawimfi.mw");
    console.log("  University: admin@mnu.mw");
    console.log("  Government: admin@dswd.gov.mw");
    console.log("  AgriTrade:  admin@agritrade.mw");
    console.log("  Password: Password123! (all accounts)\n");
    console.log("📈 Total: 59,200 payments | MWK 2.687B volume\n");
    console.log("🎯 Next: Login at http://localhost:5174\n");

    process.exit(0);
  } catch (error) {
    console.error("❌ Error:", error);
    process.exit(1);
  }
}

seedTestScenarios();
