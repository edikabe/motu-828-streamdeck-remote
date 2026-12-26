import { strToU8, zipSync } from 'fflate';

// Standalone export. No installed profile, device serial, image or personal
// setting is read. Stream Deck uses column,row coordinates in profile files.
export function profile(manifest) {
  const root = 'Profiles/03FA0EF8-6FFE-430E-BB73-D1A5E8B45103.sdProfile';
  const page = '5f21a57d-1cd6-4262-9479-ff3ec8f4abab';
  const background = 'bcdeaf6a-1131-4f85-937a-a02432755324';
  const model = '20GAA9902';
  const { UUID, Name, Version, Actions: [tile] } = manifest;
  const actions = {};
  for (let i = 0; i < 15; i++) {
    actions[`${i % 5},${Math.floor(i / 5)}`] = {
      ActionID: `b728de20-92ba-4f66-87ee-d049538f4d${i.toString().padStart(2, '0')}`,
      Name: tile.Name, UUID: tile.UUID, Plugin: { UUID, Name, Version },
      Settings: {}, State: 0, States: [{ ShowTitle: false, Title: '' }], LinkedTitle: true,
    };
  }
  const json = obj => strToU8(JSON.stringify(obj));
  return zipSync({
    'package.json': json({ AppVersion: '7.1.0.0', DeviceModel: model, DeviceSettings: null,
      FormatVersion: 1, OSType: 'macOS', OSVersion: '13.0', RequiredPlugins: [UUID] }),
    'Resources/manifest.json': json({ resources: {} }),
    [`${root}/manifest.json`]: json({ Device: { Model: model, UUID: '' }, Name: 'MOTU 828',
      Pages: { Current: page, Default: background, Pages: [page] }, Version: '3.0' }),
    [`${root}/Profiles/${background.toUpperCase()}/manifest.json`]: json({
      Controllers: [{ Actions: {}, Type: 'Keypad' }], Icon: '', Name: '',
    }),
    [`${root}/Profiles/${page.toUpperCase()}/manifest.json`]: json({
      Controllers: [{ Actions: actions, Type: 'Keypad' }], Icon: '', Name: 'MOTU 828',
    }),
  }, { mtime: new Date(2024, 0, 1) });
}
