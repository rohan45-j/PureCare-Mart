import "dotenv/config";
import { PrismaClient } from "@prisma/client";
import { hashPassword } from "../src/lib/auth/password";

const prisma = new PrismaClient();

async function createInitialAdmin() {
  const email = process.env.INITIAL_ADMIN_EMAIL?.trim().toLowerCase();
  const password = process.env.INITIAL_ADMIN_PASSWORD;
  const name = process.env.INITIAL_ADMIN_NAME?.trim() || "Store Super Admin";

  if (!email || !password) {
    console.error(
      "ERROR: INITIAL_ADMIN_EMAIL and INITIAL_ADMIN_PASSWORD environment variables are required."
    );
    process.exit(1);
  }

  if (password.length < 12) {
    console.error(
      "ERROR: INITIAL_ADMIN_PASSWORD must be at least 12 characters long."
    );
    process.exit(1);
  }

  const superAdminRole = await prisma.role.findUnique({
    where: { slug: "super-admin" },
  });

  if (!superAdminRole) {
    console.error(
      "ERROR: super-admin role not found. Run `npm run db:seed` first."
    );
    process.exit(1);
  }

  const existingUser = await prisma.user.findUnique({
    where: { email },
    include: { adminProfile: true },
  });

  if (existingUser?.adminProfile) {
    console.info(`Admin user already exists for ${email}. No changes made.`);
    return;
  }

  const passwordHash = await hashPassword(password);

  await prisma.$transaction(async (tx) => {
    const user =
      existingUser ??
      (await tx.user.create({
        data: {
          email,
          passwordHash,
          isActive: true,
        },
      }));

    await tx.adminUser.create({
      data: {
        userId: user.id,
        name,
        roleId: superAdminRole.id,
        isActive: true,
      },
    });
  });

  console.info(`Initial Super Admin created successfully for ${email}.`);
}

createInitialAdmin()
  .catch((err) => {
    console.error("Failed to create initial admin:", err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
