import type { SQLiteDatabase } from 'expo-sqlite';
import type { UserProfile } from '../domain/models';

export async function getProfile(database: Pick<SQLiteDatabase, 'getFirstAsync'>): Promise<UserProfile> {
  const profile = await database.getFirstAsync<UserProfile>(`SELECT id, height_cm AS heightCm,
    target_weight_kg AS targetWeightKg, weekly_weight_loss_kg AS weeklyWeightLossKg,
    created_at AS createdAt, updated_at AS updatedAt FROM user_profiles WHERE id = 1`);
  if (!profile) throw new Error('Local profile missing');
  return profile;
}
export async function saveHeight(database: Pick<SQLiteDatabase, 'runAsync'>, height: number | null) {
  await database.runAsync('UPDATE user_profiles SET height_cm = ?, updated_at = ? WHERE id = 1', height, new Date().toISOString());
}
export async function saveGoal(database: Pick<SQLiteDatabase, 'runAsync'>, target: number | null, weeklyLoss: number | null) {
  await database.runAsync('UPDATE user_profiles SET target_weight_kg = ?, weekly_weight_loss_kg = ?, updated_at = ? WHERE id = 1', target, weeklyLoss, new Date().toISOString());
}
