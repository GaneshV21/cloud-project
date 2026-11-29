// Sample serial console for an instance: there is no real VM behind it, so the
// boot log is generated from the instance's details (OS, name, IP, flavor).

const pad = (n) => String(n).padStart(2, "0");

// "[    3.214512]" kernel-style timestamp
const kernelTime = (seconds) => `[${seconds.toFixed(6).padStart(12, " ")}]`;

// Host name from the instance name: lowercase letters, digits and dashes
const hostnameOf = (name = "") =>
  name.toLowerCase().replace(/[^a-z0-9-]/g, "-").replace(/^-+|-+$/g, "") || "instance";

const isWindows = (os = "") => /windows/i.test(os);

const linuxLog = (instance, hostname) => {
  const bootedAt = new Date(instance.started_at ?? instance.createdAt ?? Date.now());
  const clock = `${pad(bootedAt.getHours())}:${pad(bootedAt.getMinutes())}:${pad(bootedAt.getSeconds())}`;
  return [
    `${kernelTime(0)} Linux version 6.8.0-45-generic (buildd@lcy02-amd64) x86_64`,
    `${kernelTime(0.000012)} Command line: BOOT_IMAGE=/vmlinuz root=LABEL=cloudimg-rootfs ro console=ttyS0`,
    `${kernelTime(0.081233)} smpboot: Allowing ${parseInt(instance.cpu, 10) || 1} CPUs`,
    `${kernelTime(0.152004)} Memory: ${instance.ram || "1 GB"} available`,
    `${kernelTime(1.204511)} virtio_blk virtio2: [vda] ${instance.disk || "20 GB"} disk`,
    `${kernelTime(2.871390)} EXT4-fs (vda1): mounted filesystem with ordered data mode`,
    `${kernelTime(3.420118)} systemd[1]: Hostname set to <${hostname}>.`,
    `[  OK  ] Started Journal Service.`,
    `[  OK  ] Reached target Local File Systems.`,
    `[  OK  ] Started Network Service.`,
    `cloud-init[612]: Cloud-init v. 24.1 running 'init' at ${bootedAt.toUTCString()}.`,
    `cloud-init[612]: ci-info: | eth0 | True | ${instance.ip || "-"} | 255.255.255.0 | global |`,
    `cloud-init[612]: Generating public/private ed25519 key pair.`,
    `cloud-init[612]: Authorized SSH key from keypair "${instance.keypair || "-"}".`,
    `[  OK  ] Started OpenBSD Secure Shell server.`,
    `[  OK  ] Reached target Multi-User System.`,
    `cloud-init[981]: Cloud-init v. 24.1 finished at ${clock}. Datasource DataSourceOpenStack.`,
    ``,
    `${instance.os || "Linux"} ${hostname} ttyS0`,
    ``,
  ];
};

const windowsLog = (instance, hostname) => [
  `Windows Boot Manager`,
  `Loading ${instance.os || "Windows Server"}...`,
  `Applying computer settings...`,
  `Configuring network adapter: IPv4 ${instance.ip || "-"}`,
  `Cloudbase-Init: password set for user Administrator`,
  `Cloudbase-Init: host name set to ${hostname.toUpperCase()}`,
  `Special Administration Console (SAC) ready.`,
  ``,
];

// Console details returned by GET /instance/console
const buildConsole = (instance) => {
  const hostname = hostnameOf(instance.name);
  const windows = isWindows(instance.os);
  const startedAt = new Date(instance.started_at ?? instance.createdAt ?? Date.now());
  return {
    instance_id: instance.instance_id,
    name: instance.name,
    hostname,
    status: instance.status,
    os: instance.os,
    ip: instance.ip,
    console_type: windows ? "SAC (serial)" : "Serial (ttyS0)",
    protocol: "websocket",
    connected_at: new Date(),
    started_at: startedAt,
    uptime_seconds: Math.max(0, Math.floor((Date.now() - startedAt.getTime()) / 1000)),
    // Text after the log, where the user would type
    prompt: windows ? "SAC>" : `${hostname} login:`,
    log: windows ? windowsLog(instance, hostname) : linuxLog(instance, hostname),
  };
};

module.exports = { buildConsole };
