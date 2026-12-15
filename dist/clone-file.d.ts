type Runner = (file: string, args: string[]) => void;
/**
 * Copy `src` to `dest` as a copy-on-write clone where the filesystem supports it,
 * so archive copies of conversation transcripts take no extra disk space until
 * one side changes. Falls back to a regular copy when cloning is not possible.
 *
 * macOS: Node's `COPYFILE_FICLONE` does not clone on APFS (measured on Node 25
 * and 26: a 500 MB copy used 500 MB, and `COPYFILE_FICLONE_FORCE` throws ENOSYS),
 * while `/bin/cp -c` (clonefile(2)) used 0 MB. So on darwin we shell out to
 * `cp -c`, which also replaces an existing `dest`.
 *
 * Elsewhere: `COPYFILE_FICLONE` uses the FICLONE ioctl on Linux (btrfs, XFS) and
 * silently falls back to a copy. No child process is spawned on Windows.
 */
export declare function cloneOrCopyFile(src: string, dest: string, { platform, run }?: {
    platform?: NodeJS.Platform;
    run?: Runner;
}): void;
export {};
