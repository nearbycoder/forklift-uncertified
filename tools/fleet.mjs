import { readFileSync, writeFileSync } from 'node:fs';
const models = JSON.parse(readFileSync(new URL('../content/fleet.json', import.meta.url)));
const fields = ['top', 'accel', 'turn', 'rise', 'height', 'mass', 'capacity', 'grip', 'reach'];
const rows = models.map((m, i) => {
  const parts = fields.map(k => {
    if (!Number.isFinite(m[k]) || m[k] < 0 || (!m[k] && k !== 'reach')) throw Error(m.name + ' ' + k);
    return k + ': ' + (Number.isInteger(m[k]) ? m[k] + '.0' : m[k]);
  });
  return '        ' + (i ? i : '_') + ' => Model { ' + parts.join(', ') + ' }';
});
rows.push(rows.shift());
const source = `/// Generated from content/fleet.json with node tools/fleet.mjs.
namespace haul

@derive(Copy)
pub struct Model {
${fields.map(k=>'    pub '+k+': f32').join('\n')}
}

pub const MODELS: u32 = ${models.length}

pub fn model(id: u32) -> Model {
    match id {
${rows.join('\n')}
    }
}
`;
const file = new URL('../game/haul/models.blood', import.meta.url);
if (process.argv.includes('--check')) {
  if (readFileSync(file, 'utf8') !== source) throw Error('Run node tools/fleet.mjs');
} else writeFileSync(file, source);
