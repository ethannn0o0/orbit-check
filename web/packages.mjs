import { repo } from './lab.mjs';

export const release = '0.4.0';
export const bundles = {
  'win-x64': {
    name: 'Orbit-Check-0.4.0-win-x64.zip',
    sha: '985be4900b2ec1e0ba270bbccd5413ce40303a4ac21b398bd6b97f0b5fe79308',
    size: '36.3',
  },
  'win-arm64': {
    name: 'Orbit-Check-0.4.0-win-arm64.zip',
    sha: '01b37b69531dd92c39c201272325064ae5eaf7dc23758b6b82ea3f373ba89923',
    size: '32.4',
  },
  'darwin-arm64': {
    name: 'Orbit-Check-0.4.0-darwin-arm64.tar.gz',
    sha: '5c55b040f70df5f9c17308d28ef61b5233b93d05c9a6e935616435d9874ab273',
    size: '40.8',
  },
  'darwin-x64': {
    name: 'Orbit-Check-0.4.0-darwin-x64.tar.gz',
    sha: '5ee182d9b4042a4e05eb4d24e84755e5fd8952def924191c218672fe9fc5815e',
    size: '42.0',
  },
  'linux-arm64': {
    name: 'Orbit-Check-0.4.0-linux-arm64.tar.gz',
    sha: '8a0f08a06f12c6fb867c6b83be71d954e2e2a687936c4c41e895e12a8c319f5b',
    size: '46.1',
  },
  'linux-x64': {
    name: 'Orbit-Check-0.4.0-linux-x64.tar.gz',
    sha: '44435cc2d898e92fb4438f46620d1287deb8bef9369ca8e8133655a7fb519b62',
    size: '46.3',
  },
  installer: {
    name: 'install.sh',
    sha: '6f1c10d21553777acfb608fdcfffc91b0314c57c6f8e2811177e5222d7449ecc',
    size: '0.0',
  },
};
export const asset = (id) => repo + '/releases/download/v' + release + '/' + bundles[id].name;
export const systems = { win: 'Windows', darwin: 'macOS', linux: 'Linux' };

export function launchCommand(source, platform) {
  const tool = {
    win: '.\\orbit-check.cmd',
    portable: './orbit-check',
    installed: '"$HOME/.local/bin/orbit-check"',
  }[platform];
  if (!tool || typeof tool !== 'string') throw Error('Unknown platform');
  return source.replace(/^node bin\/orbit-check\.mjs /, tool + ' ');
}
export function verifyCommand(platform) {
  if (!['darwin', 'linux'].includes(platform)) throw Error('Unknown platform');
  const bin = platform === 'darwin' ? 'shasum -a 256' : 'sha256sum';
  return (
    "printf '%s\\n' '" + bundles.installer.sha + "  install.sh' | " + bin + ' -c - && sh install.sh --start'
  );
}
