#!/usr/bin/env node
import { mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const outDir = join(root, "dist/runtime-fs");
const imagePath = join(outDir, "runtimefs.bin");
const partitionTablePath = join(root, "firmware/lumiforge-agent-c/examples/esp_idf_agent_demo/partitions.csv");
const runtimeProfile = JSON.parse(readFileSync(join(root, "templates/runtime/esp-claw-compatible.json"), "utf-8"));
const skills = JSON.parse(readFileSync(join(root, "templates/skills/skills.json"), "utf-8"));

const BYTES_PER_SECTOR = 512;
const SECTORS_PER_CLUSTER = 1;
const CLUSTER_SIZE = BYTES_PER_SECTOR * SECTORS_PER_CLUSTER;
const RESERVED_SECTORS = 1;
const FAT_COUNT = 2;
const ROOT_ENTRY_COUNT = 512;
const ROOT_DIR_SECTORS = Math.ceil((ROOT_ENTRY_COUNT * 32) / BYTES_PER_SECTOR);
const FAT16_EOC = 0xffff;

function normalizeRoot(value) {
  return value.endsWith("/") ? value.slice(0, -1) : value;
}

function normalizePath(rootPath, path) {
  const cleanRoot = normalizeRoot(rootPath || "/fatfs");
  const raw = path.startsWith("/") ? path : `${cleanRoot}/${path}`;
  const normalized = raw.replace(/\/+/g, "/");
  if (normalized.includes("..")) throw new Error(`Unsafe runtime fs path: ${path}`);
  return normalized.startsWith(cleanRoot) ? normalized : `${cleanRoot}${normalized}`;
}

function parseNumber(value) {
  const text = String(value).trim();
  if (/^0x/i.test(text)) return Number.parseInt(text, 16);
  const unit = text.match(/^(\d+)([kKmM])$/);
  if (unit) {
    const multiplier = unit[2].toLowerCase() === "m" ? 1024 * 1024 : 1024;
    return Number.parseInt(unit[1], 10) * multiplier;
  }
  return Number.parseInt(text, 10);
}

function readRuntimeFsPartition() {
  const csv = readFileSync(partitionTablePath, "utf-8");
  for (const line of csv.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const [name, type, subtype, offset, size] = trimmed.split(",").map((item) => item.trim());
    if (name === "runtimefs") {
      return {
        name,
        type,
        subtype,
        offset: parseNumber(offset),
        size: parseNumber(size)
      };
    }
  }
  throw new Error(`runtimefs partition not found in ${partitionTablePath}`);
}

function fnv1a32(input) {
  let hash = 0x811c9dc5;
  for (let index = 0; index < input.length; index += 1) {
    hash ^= input.charCodeAt(index);
    hash = Math.imul(hash, 0x01000193);
  }
  return (hash >>> 0).toString(16).padStart(8, "0");
}

function byteLength(value) {
  return Buffer.byteLength(value, "utf-8");
}

function jsonFile(value) {
  return `${JSON.stringify(value, null, 2)}\n`;
}

function makeFile(rootPath, path, kind, content) {
  const normalizedPath = normalizePath(rootPath, path);
  return {
    path: normalizedPath,
    kind,
    content,
    sizeBytes: byteLength(content),
    checksum: fnv1a32(`${normalizedPath}\n${kind}\n${content}`)
  };
}

function writeRuntimeFile(file) {
  const relative = file.path.replace(/^\/fatfs\/?/, "");
  const target = join(outDir, "files", relative);
  mkdirSync(dirname(target), { recursive: true });
  writeFileSync(target, file.content);
}

function createRuntimeFiles(rootPath) {
  const agentConfig = {
    projectId: "preview-project",
    persona: "你是一个运行在智能硬件上的 LumiForge Agent。",
    llmProvider: "openai",
    memoryMode: "local",
    skillIds: skills.map((skill) => skill.id),
    rules: [
      { id: "button.single_click", source: "button", action: "agent.chat.start", status: "enabled" },
      { id: "schedule.morning_greeting", source: "scheduler", action: "skill.daily_greeting", status: "enabled" }
    ]
  };
  const deviceIdentity = {
    deviceId: "dev_local_esp32s3",
    projectId: "preview-project",
    runtimeProfileId: runtimeProfile.id
  };
  const skillManifest = skills.map((skill) => ({
    id: skill.id,
    name: skill.name,
    entry: "SKILL.md",
    permissions: skill.permissions,
    installSource: skill.installSource,
    trustLevel: skill.trustLevel
  }));
  const files = [
    makeFile(rootPath, ".lumiforge/runtime_profile.json", "runtime_profile", jsonFile(runtimeProfile)),
    makeFile(rootPath, ".lumiforge/agent_config.json", "agent_config", jsonFile(agentConfig)),
    makeFile(rootPath, ".lumiforge/capabilities.json", "capabilities", jsonFile(runtimeProfile.capabilities)),
    makeFile(rootPath, ".lumiforge/mcp.json", "mcp_config", jsonFile(runtimeProfile.mcp)),
    makeFile(rootPath, ".lumiforge/im.json", "im_config", jsonFile(runtimeProfile.im)),
    makeFile(rootPath, ".lumiforge/web_console.json", "web_console", jsonFile(runtimeProfile.webConsole)),
    makeFile(rootPath, "device/identity.json", "device_identity", jsonFile(deviceIdentity)),
    makeFile(rootPath, runtimeProfile.memory.humanReadableFile, "memory", "# MEMORY\n"),
    makeFile(rootPath, runtimeProfile.memory.recordsFile, "memory", ""),
    makeFile(rootPath, runtimeProfile.memory.indexFile, "memory", "{}\n"),
    makeFile(rootPath, runtimeProfile.memory.digestFile, "memory", ""),
    makeFile(rootPath, runtimeProfile.memory.personaFiles.user, "memory", "# User\n"),
    makeFile(rootPath, runtimeProfile.memory.personaFiles.soul, "memory", "# Soul\n"),
    makeFile(rootPath, runtimeProfile.memory.personaFiles.identity, "memory", "# Identity\n"),
    makeFile(rootPath, `${runtimeProfile.fileSystem.skillsDir}/skills.manifest.json`, "skill_manifest", jsonFile(skillManifest)),
    makeFile(rootPath, `${runtimeProfile.fileSystem.routerRulesDir}/rules.json`, "router_rules", jsonFile(agentConfig.rules)),
    makeFile(rootPath, `${runtimeProfile.fileSystem.schedulerDir}/scheduler.json`, "scheduler", jsonFile([]))
  ].sort((a, b) => a.path.localeCompare(b.path));

  const manifest = {
    id: "runtime-fs-preview",
    format: "lumiforge-runtime-fs-package",
    version: "0.2.0",
    root: rootPath,
    runtimeProfileId: runtimeProfile.id,
    deviceIdentity,
    generatedAt: new Date().toISOString(),
    fileCount: files.length + 1,
    checksumAlgorithm: "fnv1a32",
    files: files.map((file) => ({ path: file.path, kind: file.kind, sizeBytes: file.sizeBytes, checksum: file.checksum }))
  };
  manifest.checksum = fnv1a32(JSON.stringify(manifest));
  const manifestFile = makeFile(rootPath, ".lumiforge/runtime-fs.manifest.json", "manifest", jsonFile(manifest));
  const finalFiles = [manifestFile, ...files].sort((a, b) => a.path.localeCompare(b.path));
  manifest.totalSizeBytes = finalFiles.reduce((sum, file) => sum + file.sizeBytes, 0);
  manifest.fileCount = finalFiles.length;
  manifest.files = finalFiles.map((file) => ({ path: file.path, kind: file.kind, sizeBytes: file.sizeBytes, checksum: file.checksum }));
  return { manifest, files: finalFiles };
}

function createDir(name, parent = null) {
  return {
    type: "dir",
    name,
    parent,
    children: new Map(),
    shortName: null,
    startCluster: 0,
    clusterCount: 0
  };
}

function createFile(name, parent, content) {
  return {
    type: "file",
    name,
    parent,
    content: Buffer.from(content, "utf-8"),
    shortName: null,
    startCluster: 0,
    clusterCount: 0
  };
}

function buildTree(files, rootPath) {
  const tree = createDir("");
  for (const file of files) {
    const relative = file.path.replace(`${rootPath}/`, "");
    const parts = relative.split("/").filter(Boolean);
    if (parts.length === 0) throw new Error(`Invalid runtime fs file path: ${file.path}`);
    let dir = tree;
    for (const part of parts.slice(0, -1)) {
      const existing = dir.children.get(part);
      if (existing && existing.type !== "dir") throw new Error(`Runtime fs path collides with file: ${file.path}`);
      if (!existing) dir.children.set(part, createDir(part, dir));
      dir = dir.children.get(part);
    }
    const name = parts.at(-1);
    if (dir.children.has(name)) throw new Error(`Duplicate runtime fs path: ${file.path}`);
    dir.children.set(name, createFile(name, dir, file.content));
  }
  return tree;
}

function sortedChildren(dir) {
  return Array.from(dir.children.values()).sort((a, b) => {
    if (a.type !== b.type) return a.type === "dir" ? -1 : 1;
    return a.name.localeCompare(b.name);
  });
}

function sanitizeShortPart(value, fallback) {
  const cleaned = value
    .normalize("NFKD")
    .replace(/[^\x20-\x7e]/g, "")
    .toUpperCase()
    .replace(/[^A-Z0-9$%'-_@~`!(){}^#&]/g, "");
  return cleaned || fallback;
}

function splitNameForShortName(name, isDir) {
  if (isDir) return { base: name, ext: "" };
  const dot = name.lastIndexOf(".");
  if (dot > 0 && dot < name.length - 1) {
    return { base: name.slice(0, dot), ext: name.slice(dot + 1) };
  }
  return { base: name, ext: "" };
}

function shortNameBuffer(base, ext) {
  const buffer = Buffer.alloc(11, 0x20);
  buffer.write(base.slice(0, 8), 0, "ascii");
  buffer.write(ext.slice(0, 3), 8, "ascii");
  return buffer;
}

function generateShortName(name, isDir, used) {
  const { base, ext } = splitNameForShortName(name, isDir);
  const cleanExt = sanitizeShortPart(ext, "").slice(0, 3);
  const cleanBase = sanitizeShortPart(base.replace(/^\.+/, ""), isDir ? "DIR" : "FILE");
  let candidateBase = cleanBase.slice(0, 8);
  let candidateExt = cleanExt;
  let key = shortNameBuffer(candidateBase, candidateExt).toString("binary");
  if (!used.has(key) && cleanBase.length <= 8 && cleanExt.length <= 3 && !name.startsWith(".")) {
    used.add(key);
    return shortNameBuffer(candidateBase, candidateExt);
  }

  for (let index = 1; index < 100000; index += 1) {
    const suffix = `~${index}`;
    candidateBase = `${cleanBase.slice(0, Math.max(1, 8 - suffix.length))}${suffix}`;
    key = shortNameBuffer(candidateBase, candidateExt).toString("binary");
    if (!used.has(key)) {
      used.add(key);
      return shortNameBuffer(candidateBase, candidateExt);
    }
  }
  throw new Error(`Unable to allocate FAT short name for ${name}`);
}

function assignShortNames(dir) {
  const used = new Set();
  for (const child of sortedChildren(dir)) {
    child.shortName = generateShortName(child.name, child.type === "dir", used);
    if (child.type === "dir") assignShortNames(child);
  }
}

function lfnChecksum(shortName) {
  let sum = 0;
  for (const byte of shortName) {
    sum = ((sum & 1) ? 0x80 : 0) + (sum >> 1) + byte;
    sum &= 0xff;
  }
  return sum;
}

function lfnEntry(order, namePart, checksum, isLast) {
  const buffer = Buffer.alloc(32, 0xff);
  buffer[0] = order | (isLast ? 0x40 : 0);
  buffer[11] = 0x0f;
  buffer[12] = 0;
  buffer[13] = checksum;
  buffer[26] = 0;
  buffer[27] = 0;
  const slots = [1, 3, 5, 7, 9, 14, 16, 18, 20, 22, 24, 28, 30];
  const codeUnits = [];
  for (let index = 0; index < namePart.length; index += 1) codeUnits.push(namePart.charCodeAt(index));
  for (let index = 0; index < slots.length; index += 1) {
    const value = index < codeUnits.length ? codeUnits[index] : index === codeUnits.length ? 0x0000 : 0xffff;
    buffer.writeUInt16LE(value, slots[index]);
  }
  return buffer;
}

function makeLfnEntries(name, shortName) {
  const checksum = lfnChecksum(shortName);
  const chunks = [];
  for (let index = 0; index < name.length; index += 13) chunks.push(name.slice(index, index + 13));
  const entries = [];
  for (let index = chunks.length - 1; index >= 0; index -= 1) {
    entries.push(lfnEntry(index + 1, chunks[index], checksum, index === chunks.length - 1));
  }
  return entries;
}

function dateWord() {
  return ((2026 - 1980) << 9) | (6 << 5) | 30;
}

function timeWord() {
  return 0;
}

function sfnEntry(node) {
  const buffer = Buffer.alloc(32, 0);
  node.shortName.copy(buffer, 0);
  buffer[11] = node.type === "dir" ? 0x10 : 0x20;
  buffer.writeUInt16LE(timeWord(), 14);
  buffer.writeUInt16LE(dateWord(), 16);
  buffer.writeUInt16LE(dateWord(), 18);
  buffer.writeUInt16LE(timeWord(), 22);
  buffer.writeUInt16LE(dateWord(), 24);
  buffer.writeUInt16LE(node.startCluster, 26);
  buffer.writeUInt32LE(node.type === "file" ? node.content.length : 0, 28);
  return buffer;
}

function dotEntry(name, cluster) {
  const buffer = Buffer.alloc(32, 0);
  Buffer.from(name.padEnd(11, " "), "ascii").copy(buffer, 0);
  buffer[11] = 0x10;
  buffer.writeUInt16LE(timeWord(), 14);
  buffer.writeUInt16LE(dateWord(), 16);
  buffer.writeUInt16LE(dateWord(), 18);
  buffer.writeUInt16LE(timeWord(), 22);
  buffer.writeUInt16LE(dateWord(), 24);
  buffer.writeUInt16LE(cluster, 26);
  return buffer;
}

function childEntryBuffers(node) {
  return [...makeLfnEntries(node.name, node.shortName), sfnEntry(node)];
}

function directoryEntryBuffers(dir) {
  const entries = [];
  if (dir.parent) {
    entries.push(dotEntry(".", dir.startCluster));
    entries.push(dotEntry("..", dir.parent.startCluster || 0));
  }
  for (const child of sortedChildren(dir)) entries.push(...childEntryBuffers(child));
  return entries;
}

function computeDirectoryClusterCounts(dir) {
  for (const child of sortedChildren(dir)) {
    if (child.type === "dir") computeDirectoryClusterCounts(child);
  }
  if (dir.parent) {
    const entryBytes = (directoryEntryBuffers(dir).length + 1) * 32;
    dir.clusterCount = Math.max(1, Math.ceil(entryBytes / CLUSTER_SIZE));
  }
}

function computeFileClusterCounts(dir) {
  for (const child of sortedChildren(dir)) {
    if (child.type === "file") {
      child.clusterCount = child.content.length === 0 ? 0 : Math.ceil(child.content.length / CLUSTER_SIZE);
    } else {
      computeFileClusterCounts(child);
    }
  }
}

function allocateClusters(tree, totalClusters) {
  let nextCluster = 2;
  const allocations = [];
  function allocate(node) {
    if (node.clusterCount > 0) {
      if (nextCluster + node.clusterCount - 2 > totalClusters) {
        throw new Error(`Runtime FS image is too small for generated files; need cluster ${nextCluster}`);
      }
      node.startCluster = nextCluster;
      allocations.push(node);
      nextCluster += node.clusterCount;
    }
  }
  function visit(dir) {
    for (const child of sortedChildren(dir)) {
      allocate(child);
      if (child.type === "dir") visit(child);
    }
  }
  visit(tree);
  return allocations;
}

function calculateFatLayout(imageSize) {
  if (imageSize % BYTES_PER_SECTOR !== 0) throw new Error(`Runtime FS image size must align to ${BYTES_PER_SECTOR} bytes`);
  const totalSectors = imageSize / BYTES_PER_SECTOR;
  let fatSectors = 1;
  let dataSectors = 0;
  let totalClusters = 0;
  for (;;) {
    dataSectors = totalSectors - RESERVED_SECTORS - ROOT_DIR_SECTORS - FAT_COUNT * fatSectors;
    totalClusters = Math.floor(dataSectors / SECTORS_PER_CLUSTER);
    const nextFatSectors = Math.ceil((totalClusters + 2) * 2 / BYTES_PER_SECTOR);
    if (nextFatSectors === fatSectors) break;
    fatSectors = nextFatSectors;
  }
  if (totalClusters < 4085) throw new Error("Runtime FS image is too small for FAT16");
  if (totalClusters >= 65525) throw new Error("Runtime FS image is too large for FAT16 with the current cluster size");
  const firstRootSector = RESERVED_SECTORS + FAT_COUNT * fatSectors;
  const firstDataSector = firstRootSector + ROOT_DIR_SECTORS;
  return { imageSize, totalSectors, fatSectors, dataSectors, totalClusters, firstRootSector, firstDataSector };
}

function writeBootSector(image, layout) {
  const sector = Buffer.alloc(BYTES_PER_SECTOR, 0);
  Buffer.from([0xeb, 0x3c, 0x90]).copy(sector, 0);
  Buffer.from("MSDOS5.0", "ascii").copy(sector, 3);
  sector.writeUInt16LE(BYTES_PER_SECTOR, 11);
  sector[13] = SECTORS_PER_CLUSTER;
  sector.writeUInt16LE(RESERVED_SECTORS, 14);
  sector[16] = FAT_COUNT;
  sector.writeUInt16LE(ROOT_ENTRY_COUNT, 17);
  if (layout.totalSectors < 0x10000) sector.writeUInt16LE(layout.totalSectors, 19);
  sector[21] = 0xf8;
  sector.writeUInt16LE(layout.fatSectors, 22);
  sector.writeUInt16LE(63, 24);
  sector.writeUInt16LE(255, 26);
  sector.writeUInt32LE(0, 28);
  if (layout.totalSectors >= 0x10000) sector.writeUInt32LE(layout.totalSectors, 32);
  sector[36] = 0x80;
  sector[38] = 0x29;
  sector.writeUInt32LE(0x4c554d49, 39);
  Buffer.from("LUMIFORGE  ", "ascii").copy(sector, 43);
  Buffer.from("FAT16   ", "ascii").copy(sector, 54);
  sector[510] = 0x55;
  sector[511] = 0xaa;
  sector.copy(image, 0);
}

function writeFatTables(image, layout, allocations) {
  const fat = Buffer.alloc(layout.fatSectors * BYTES_PER_SECTOR, 0);
  fat.writeUInt16LE(0xfff8, 0);
  fat.writeUInt16LE(FAT16_EOC, 2);
  for (const node of allocations) {
    for (let index = 0; index < node.clusterCount; index += 1) {
      const cluster = node.startCluster + index;
      const next = index === node.clusterCount - 1 ? FAT16_EOC : cluster + 1;
      fat.writeUInt16LE(next, cluster * 2);
    }
  }
  const firstFatOffset = RESERVED_SECTORS * BYTES_PER_SECTOR;
  for (let index = 0; index < FAT_COUNT; index += 1) {
    fat.copy(image, firstFatOffset + index * fat.length);
  }
}

function clusterOffset(layout, cluster) {
  return (layout.firstDataSector + (cluster - 2) * SECTORS_PER_CLUSTER) * BYTES_PER_SECTOR;
}

function writeClusterData(image, layout, node, content) {
  if (node.clusterCount === 0) return;
  const target = Buffer.alloc(node.clusterCount * CLUSTER_SIZE, 0);
  content.copy(target, 0, 0, Math.min(content.length, target.length));
  target.copy(image, clusterOffset(layout, node.startCluster));
}

function directoryContentBuffer(dir) {
  const entries = directoryEntryBuffers(dir);
  const size = dir.parent ? dir.clusterCount * CLUSTER_SIZE : ROOT_DIR_SECTORS * BYTES_PER_SECTOR;
  const buffer = Buffer.alloc(size, 0);
  if ((entries.length + 1) * 32 > size) throw new Error(`Directory ${dir.name || "/"} does not fit in FAT directory table`);
  entries.forEach((entry, index) => entry.copy(buffer, index * 32));
  return buffer;
}

function writeDirectoriesAndFiles(image, layout, tree) {
  const rootOffset = layout.firstRootSector * BYTES_PER_SECTOR;
  directoryContentBuffer(tree).copy(image, rootOffset);

  function visit(dir) {
    for (const child of sortedChildren(dir)) {
      if (child.type === "dir") {
        writeClusterData(image, layout, child, directoryContentBuffer(child));
        visit(child);
      } else {
        writeClusterData(image, layout, child, child.content);
      }
    }
  }
  visit(tree);
}

function buildFat16Image(files, rootPath, imageSize) {
  const layout = calculateFatLayout(imageSize);
  const tree = buildTree(files, rootPath);
  assignShortNames(tree);
  computeDirectoryClusterCounts(tree);
  computeFileClusterCounts(tree);
  const allocations = allocateClusters(tree, layout.totalClusters);
  const image = Buffer.alloc(imageSize, 0);
  writeBootSector(image, layout);
  writeFatTables(image, layout, allocations);
  writeDirectoriesAndFiles(image, layout, tree);
  return {
    image,
    layout,
    allocatedClusters: allocations.reduce((sum, node) => sum + node.clusterCount, 0)
  };
}

function main() {
  const rootPath = normalizeRoot(runtimeProfile.fileSystem.root || "/fatfs");
  const partition = readRuntimeFsPartition();
  if (partition.offset !== 0x210000) {
    throw new Error(`runtimefs partition offset must stay aligned to 0x210000, found 0x${partition.offset.toString(16)}`);
  }
  const { manifest, files } = createRuntimeFiles(rootPath);
  const fatImage = buildFat16Image(files, rootPath, partition.size);

  rmSync(outDir, { recursive: true, force: true });
  mkdirSync(outDir, { recursive: true });
  for (const file of files) writeRuntimeFile(file);
  writeFileSync(join(outDir, "manifest.json"), jsonFile(manifest));
  writeFileSync(imagePath, fatImage.image);

  console.log(JSON.stringify({
    outDir,
    image: imagePath,
    imageFormat: "fat16",
    imageSizeBytes: fatImage.image.length,
    partitionOffset: `0x${partition.offset.toString(16)}`,
    partitionSize: `0x${partition.size.toString(16)}`,
    fileCount: files.length,
    totalPayloadBytes: manifest.totalSizeBytes,
    allocatedClusters: fatImage.allocatedClusters,
    totalClusters: fatImage.layout.totalClusters,
    checksum: manifest.checksum
  }, null, 2));
}

main();
