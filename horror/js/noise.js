// 소음 반경(m). 추격자는 이 반경 안의 소리를 듣는다.
export const NOISE = { idle: 0, crouch: 2.5, walk: 7, run: 15, door: 11, key: 6, enemyDoor: 9 };

export function moveNoiseRadius({ moving, crouch = false, run = false }) {
  if (!moving) return NOISE.idle;
  if (crouch) return NOISE.crouch;
  if (run) return NOISE.run;
  return NOISE.walk;
}
