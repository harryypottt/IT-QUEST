export interface RankResult {
  tier: string;
  rpEarned: number;
  newRp: number;
}

// 🏆 Rank Tier Thresholds (I - III Sub-tiers)
export const getRankTier = (rp: number): string => {
  if (rp >= 2000) return 'Legend';
  if (rp >= 1500) return 'Diamond';

  // Platinum (1000 - 1499)
  if (rp >= 1330) return 'Platinum III';
  if (rp >= 1160) return 'Platinum II';
  if (rp >= 1000) return 'Platinum I';

  // Gold (600 - 999)
  if (rp >= 860) return 'Gold III';
  if (rp >= 730) return 'Gold II';
  if (rp >= 600) return 'Gold I';

  // Silver (300 - 599 -> 100 RP bawat sub-tier)
  if (rp >= 500) return 'Silver III';
  if (rp >= 400) return 'Silver II';
  if (rp >= 300) return 'Silver I';

  // Bronze (0 - 299 -> 100 RP bawat sub-tier)
  if (rp >= 200) return 'Bronze III';
  if (rp >= 100) return 'Bronze II';
  return 'Bronze I';
};

// 🎯 RP Earned/Lost Logic
export const calculateRpChange = (won: boolean, percentage: number): number => {
  if (won) {
    // Perfect Win = +50 RP, Standard Win = +25 RP
    return percentage === 100 ? 50 : 25;
  }
  // Loss = -15 RP
  return -15;
};