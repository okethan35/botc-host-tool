import { PrismaClient, Prisma } from '@prisma/client';
import { PRESET_SCRIPTS, ROLE_CATALOG } from '../src/scripts/role-catalog';

const prisma = new PrismaClient();

// SetupEffect is a discriminated union (shared/src/types/role.ts); Prisma's Json
// input type can't structurally verify every branch (e.g. overrideBaseTable's
// Record<number, TeamComposition>), so the cast is explicit here at the DB boundary.
function toJsonInput(value: unknown): Prisma.InputJsonValue | typeof Prisma.JsonNull {
  return value === null || value === undefined ? Prisma.JsonNull : (value as Prisma.InputJsonValue);
}

async function main() {
  // --- Roles: upsert the global catalog by catalogKey -----------------------
  // Keyed on catalogKey (not id) so re-seeding updates text in place and existing
  // Player.roleId references keep resolving.
  for (const role of ROLE_CATALOG) {
    const fields = {
      team: role.team,
      abilityText: role.abilityText,
      faqText: role.faqText,
      firstNightOrder: role.firstNightOrder,
      otherNightOrder: role.otherNightOrder,
      reminderText: role.reminderText,
      setupEffect: toJsonInput(role.setupEffect),
    };
    await prisma.role.upsert({
      where: { catalogKey: role.name },
      update: fields,
      create: { name: role.name, catalogKey: role.name, ...fields },
    });
  }

  const roleIdByName = new Map(
    (await prisma.role.findMany({ where: { catalogKey: { not: null } }, select: { id: true, name: true } })).map((r) => [r.name, r.id]),
  );

  // --- Preset scripts + their membership ------------------------------------
  for (const script of PRESET_SCRIPTS) {
    await prisma.script.upsert({
      where: { id: script.id },
      update: { name: script.name, isPreset: true },
      create: { id: script.id, name: script.name, isPreset: true },
    });

    const roleIds = script.roleNames.map((name) => {
      const id = roleIdByName.get(name);
      if (!id) throw new Error(`Preset "${script.name}" references unknown role "${name}".`);
      return id;
    });

    // Reconcile membership for presets only - custom scripts are user data and
    // must never be touched by a deploy-time seed.
    await prisma.$transaction([
      prisma.scriptRole.deleteMany({ where: { scriptId: script.id, roleId: { notIn: roleIds } } }),
      prisma.scriptRole.createMany({
        data: roleIds.map((roleId) => ({ scriptId: script.id, roleId })),
        skipDuplicates: true,
      }),
    ]);
  }

  const customCount = await prisma.script.count({ where: { isPreset: false } });
  console.log(
    `Seeded ${ROLE_CATALOG.length} roles and ${PRESET_SCRIPTS.length} preset scripts ` +
      `(${PRESET_SCRIPTS.map((s) => `${s.name}: ${s.roleNames.length}`).join(', ')}). ` +
      `${customCount} custom script(s) left untouched.`,
  );
}

main()
  .catch((err) => {
    console.error(err);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
