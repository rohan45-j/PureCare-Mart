
const { PrismaClient } = require("@prisma/client");

const prisma = new PrismaClient();

async function main() {
    // Neon database-এর existing table list
    const tables = await prisma.$queryRaw`
    SELECT tablename
    FROM pg_tables
    WHERE schemaname = 'public'
    ORDER BY tablename
  `;

    console.log("\nTotal existing tables:", tables.length);

    // প্রতিটি table-এর row count
    for (const table of tables) {
        const name = table.tablename;

        const result = await prisma.$queryRawUnsafe(
            `SELECT COUNT(*)::int AS total FROM "${name}"`
        );

        console.log(`${name}: ${result[0].total} rows`);
    }
}

main()
    .catch((error) => {
        console.error("Database check failed:", error);
    })
    .finally(async () => {
        await prisma.$disconnect();
    });
