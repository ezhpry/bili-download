import { exec, execSync } from "child_process"
import fs from "fs"

function execAsync(cmd) {
  return new Promise((resolve, reject) => {
    exec(cmd, (err, stdout, stderr) => {
      if (err) reject(err)
      else resolve({ stdout, stderr })
    })
  })
}

function checkFfmpeg() {
  try {
    execSync("ffmpeg -version", { stdio: "ignore" })
  } catch {
    throw new Error("ffmpeg 未安装或不在 PATH 中")
  }
}

// 将视频转换为gif
export async function convertVideoToGif(src, dest) {
  checkFfmpeg()
  const dir = dest.split("/").slice(0, -1).join("/") || "."
  fs.mkdirSync(dir, { recursive: true })
  const cmd = `ffmpeg -i "${src}" -vf "fps=5,scale=480:-1:flags=lanczos" -y "${dest}"`
  await execAsync(cmd)
}

// 合并视频和音频（DASH 格式）
export async function mergeVideoAndAudio(video_path, audio_path, output_path) {
  checkFfmpeg()
  const dir = output_path.split("/").slice(0, -1).join("/") || "."
  fs.mkdirSync(dir, { recursive: true })
  const cmd = `ffmpeg -i "${video_path}" -i "${audio_path}" -c:v copy -c:a aac -y "${output_path}"`
  await execAsync(cmd)
}
