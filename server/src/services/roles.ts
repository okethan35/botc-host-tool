import type { Role as PrismaRole } from '@prisma/client';
import type { Role, SetupEffect } from 'shared';

export function toSharedRole(role: PrismaRole): Role {
  return {
    id: role.id,
    name: role.name,
    team: role.team,
    abilityText: role.abilityText,
    faqText: role.faqText,
    firstNightOrder: role.firstNightOrder,
    otherNightOrder: role.otherNightOrder,
    reminderText: role.reminderText,
    setupEffect: (role.setupEffect as unknown as SetupEffect | null) ?? null,
    iconUrl: role.iconUrl,
  };
}
