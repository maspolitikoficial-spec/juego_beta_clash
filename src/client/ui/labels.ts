import type { DeployError, Role } from '../../sim';

export const ROLE_NAMES: Record<Role, string> = {
  tank: 'Tanque',
  warrior: 'Guerrero',
  ranged: 'Distancia',
  assassin: 'Asesino',
  support: 'Apoyo',
  control: 'Control',
  summoner: 'Invocador',
  specialist: 'Especialista',
  defensive: 'Defensa',
  swarm: 'Enjambre',
};

export const DEPLOY_ERRORS: Record<DeployError, string> = {
  ended: 'La Vigilia ha terminado',
  invalidCard: 'Carta no disponible',
  energy: 'Te falta Lumbre',
  zone: 'Solo puedes invocar en tu zona',
  blocked: 'Ese sitio está ocupado',
  cap: 'Demasiadas unidades en el campo',
};

export function formatTime(seconds: number): string {
  const s = Math.max(0, Math.ceil(seconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}
