/** Finds this computer's address on the home network. */
import { createSocket } from 'node:dgram';
import { networkInterfaces } from 'node:os';

/** Adapters made by software. Other people's phones cannot reach these. */
const VIRTUAL =
  /vethernet|virtual|vmware|vbox|docker|wsl|hyper-v|loopback|tailscale|zerotier|hamachi|radmin|vpn|^(br-|veth|tun|tap|utun|wg)/i;
const HOME_RANGE = /^(192\.168\.|10\.|172\.(1[6-9]|2\d|3[01])\.)/;

/** The local address used to reach the internet. Connecting a UDP socket sends nothing. */
function routedAddress() {
  return new Promise((resolve) => {
    const socket = createSocket('udp4');
    const finish = (address) => {
      socket.close();
      resolve(address);
    };
    socket.once('error', () => finish(null));
    socket.connect(53, '1.1.1.1', () => finish(socket.address().address));
  });
}

/** Picks the address friends on the same Wi-Fi can most likely open, or null. */
export function pickAddress(interfaces, routed) {
  const usable = Object.entries(interfaces).flatMap(([name, addresses]) =>
    VIRTUAL.test(name)
      ? []
      : (addresses ?? [])
          .filter(({ family, internal, address }) => family === 'IPv4' && !internal && HOME_RANGE.test(address))
          .map(({ address }) => address),
  );
  return usable.find((address) => address === routed) ?? usable[0] ?? null;
}

export async function wifiAddress() {
  return pickAddress(networkInterfaces(), await routedAddress());
}
