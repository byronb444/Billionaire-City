/**
 * BILLIONAIRE CITY — Core game service layer
 * Thin orchestration on top of the store. Keeps server.js clean.
 */

const store = require('./store');

function getGameInfo() {
  return {
    ok: true,
    game: 'BILLIONAIRE CITY',
    version: '0.2.0',
    tagline: 'Start with nothing. Build an empire. Own the city.',
    description: 'Open-world business & career empire simulator. Work real jobs, build companies, hire players, dominate markets.',
    features: [
      'Interactive career gameplay (trucking, tire shops, clothing, tax firms…)',
      'Business ownership & progression',
      'Load board & delivery system',
      'Player employment marketplace (foundation)',
      'Net-worth based empire levels',
      'Live dashboard',
    ],
    businessTypes: store.BUSINESS_TYPES,
  };
}

module.exports = {
  getGameInfo,
  ...store,
};
