import { strToU8, zipSync } from 'fflate';

// Standalone export. No installed profile, device serial, image or personal
// setting is read. Stream Deck uses column,row coordinates in profile files.
export function profile(manifest) {
  const root = 'Profiles/744AA975-3BB8-47D6-8F91-46C16296BCB7.sdProfile';
  const page = 'd95c9048-6de2-48f6-822c-9b840787f806';
  const background = '64a5888f-38ad-4342-8691-9328774152a7';
  const model = '20GAA9902';
  const { UUID, Name, Version, Actions: [tile] } = manifest;
  const actions = {};
  for (let i = 0; i < 15; i++) {
    actions[`${i % 5},${Math.floor(i / 5)}`] = {
      ActionID: `a614d019-eeb8-44b4-9ed1-84725a6586${i.toString().padStart(2, '0')}`,
      Name: tile.Name, UUID: tile.UUID, Plugin: { UUID, Name, Version },
      Settings: {}, State: 0, States: [{ ShowTitle: false, Title: '' }], LinkedTitle: true,
    };
  }
  const json = obj => strToU8(JSON.stringify(obj));
  return zipSync({
    'package.json': json({ AppVersion: '7.1.0.0', DeviceModel: model, DeviceSettings: null,
      FormatVersion: 1, OSType: 'macOS', OSVersion: '13.0', RequiredPlugins: [UUID] }),
    'Resources/manifest.json': json({ resources: {} }),
    [`${root}/manifest.json`]: json({ Device: { Model: model, UUID: '' }, Name,
      Pages: { Current: page, Default: background, Pages: [page] }, Version: '3.0' }),
    [`${root}/Profiles/${background.toUpperCase()}/manifest.json`]: json({
      Controllers: [{ Actions: {}, Type: 'Keypad' }], Icon: '', Name: '',
    }),
    [`${root}/Profiles/${page.toUpperCase()}/manifest.json`]: json({
      Controllers: [{ Actions: actions, Type: 'Keypad' }], Icon: '', Name,
    }),
  }, { mtime: new Date(2024, 0, 1) });
}
