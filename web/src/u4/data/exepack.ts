/**
 * exepack.ts
 *
 * AVATAR.EXE as DOS has it in memory once it has run: the program is EXEPACKed (Microsoft's packer), its image
 * stored with runs of a byte (0xB0) and stretches as they are (0xB2) read from the end backwards, and unpacked over
 * itself by a stub whose header ends "RB". Most of the data segment's text lies in the file as it is, but some of
 * its tables (Peer's tile classes, D_2F72) were packed into runs: read from this image, every table is at its
 * decompile address, D_xxxx, from the one data segment (itemText.ts DS).
 */

/** The image's start in the file: the MZ header's size in paragraphs. */
const headerSize = (exe: Uint8Array): number => (exe[8] | (exe[9] << 8)) * 16;

/** The unpacked image (the EXEPACK header's paragraphs long); throws on a file that is not EXEPACKed as AVATAR.EXE is. */
export function unpackExe(exe: Uint8Array): Uint8Array {
  const image = exe.subarray(headerSize(exe));
  // The stub's header, on a paragraph near the file's end: real IP, CS, memory start, its size, SP, SS, the image's
  // length in paragraphs, skip, "RB".
  let header = -1;
  for (let i = (image.length - 18) & ~15; i >= 0; i -= 16)
    if (image[i + 16] === 0x52 && image[i + 17] === 0x42) {
      header = i;
      break;
    }
  if (header < 0) throw new Error('not EXEPACKed');
  const length = (image[header + 12] | (image[header + 13] << 8)) * 16;
  const packed = image.subarray(0, header);
  const out = new Uint8Array(length);
  let src = packed.length - 1;
  while (src >= 0 && packed[src] === 0xff) src--; // the padding to a paragraph
  let dst = length - 1;
  for (;;) {
    const cmd = packed[src--];
    const count = (packed[src--] << 8) | packed[src--];
    if ((cmd & 0xfe) === 0xb0) {
      const fill = packed[src--];
      for (let i = 0; i < count; i++) out[dst--] = fill;
    } else if ((cmd & 0xfe) === 0xb2) for (let i = 0; i < count; i++) out[dst--] = packed[src--];
    else throw new Error(`EXEPACK: bad run 0x${cmd.toString(16)}`);
    if (cmd & 1) break;
  }
  // What lies below the last run was never packed: it stays where it is.
  out.set(packed.subarray(0, src + 1));
  return out;
}
