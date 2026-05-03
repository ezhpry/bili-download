import axios from "axios"
import fs from "fs"
import path from "path"
import { mergeVideoAndAudio, convertVideoToGif } from "./tool.js"

const API = {
  view: "https://api.bilibili.com/x/web-interface/view",
  playurl: "https://api.bilibili.com/x/player/playurl",
}

const BILI_HEADERS = {
  Referer: "https://www.bilibili.com",
  "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36",
}

// 1. 获取 video 信息
async function getVideoInfo(bvid) {
  const url = `${API.view}?bvid=${bvid}`
  const res = await axios.get(url)
  const json = res.data

  if (json.code !== 0) {
    throw new Error("view API error: " + json.message)
  }

  return json.data
}

// 2. 获取 video 的 playurl
async function getVideoPlayUrl(bvid, cid) {
  const url = new URL(API.playurl)
  url.searchParams.set("bvid", bvid)
  url.searchParams.set("cid", cid)
  url.searchParams.set("qn", "80") // 80=1080P
  url.searchParams.set("fnval", "4048") // DASH格式
  const res = await axios.get(url, {
    headers: BILI_HEADERS,
  })
  const json = res.data
  if (json.code !== 0) {
    throw new Error("playurl API error: " + json.message)
  }
  return json.data
}

async function downloadFile(url, dir, filename) {
  const fullPath = path.join(dir, filename)
  fs.mkdirSync(dir, { recursive: true })

  const response = await axios.get(url, {
    responseType: "stream",
    headers: BILI_HEADERS,
  })

  const writer = fs.createWriteStream(fullPath)
  response.data.pipe(writer)

  return new Promise((resolve, reject) => {
    writer.on("finish", () => resolve(fullPath))
    writer.on("error", (err) => {
      fs.unlink(fullPath, () => {}) // 清理残留文件
      reject(err)
    })
  })
}

function pickBest(streams) {
  return streams.sort((a, b) => b.id - a.id)[0]
}

async function resolveSources(bvid) {
  console.log("📡 正在获取视频信息...")
  const info = await getVideoInfo(bvid)
  console.log(`📺 标题: ${info.title}`)

  console.log("🔗 正在获取播放地址...")
  const play = await getVideoPlayUrl(bvid, info.cid)

  const video = pickBest(play.dash.video)
  const audio = pickBest(play.dash.audio)
  console.log(`🎬 视频流: ${video.codecs} (id=${video.id})`)
  console.log(`🎵 音频流: ${audio.codecs} (id=${audio.id})`)

  const safeName = info.title.replace(/[\\/:*?"<>|]/g, "").trim()
  return { safeName, video, audio }
}

async function downloadBiliVideo(sources, outputDir = "./downloads") {
  const { safeName, video, audio } = sources

  console.log("⏳ 正在下载视频流和音频流...")
  const [videoPath, audioPath] = await Promise.all([
    downloadFile(video.baseUrl, outputDir, `${safeName}_video.m4s`),
    downloadFile(audio.baseUrl, outputDir, `${safeName}_audio.m4s`),
  ])
  console.log("✅ 下载完成")

  const outputPath = path.join(outputDir, `${safeName}.mp4`)
  console.log("🔧 正在合并...")
  await mergeVideoAndAudio(videoPath, audioPath, outputPath)

  fs.unlinkSync(videoPath)
  fs.unlinkSync(audioPath)

  console.log(`✨ 完成: ${outputPath}`)
  return outputPath
}

const HELP = [
  "用法:",
  "  node main.js download <BV号>          下载视频",
  "  node main.js download <BV号> --gif    下载并转为 GIF",
  "  node main.js download <BV号> --audio  仅下载音频",
  "  node main.js convert <src> <dest>     视频转 GIF",
  "",
  "示例:",
  "  node main.js download BV1DKR3BJELr",
  "  node main.js download BV1DKR3BJELr --gif",
  "  node main.js download BV1DKR3BJELr --audio",
  "  node main.js convert ./video.mp4 ./output.gif",
].join("\n")

async function cmdDownload(args) {
  const bvid = args[0]
  if (!bvid) throw new Error("请提供 BV 号\n\n" + HELP)

  const sources = await resolveSources(bvid)

  if (args.includes("--audio")) {
    const audioPath = await downloadFile(sources.audio.baseUrl, "./downloads", `${sources.safeName}.m4a`)
    console.log(`✨ 音频完成: ${audioPath}`)
    return
  }

  const outputPath = await downloadBiliVideo(sources)

  if (args.includes("--gif")) {
    const gifPath = outputPath.replace(/\.mp4$/, ".gif")
    console.log("🎞️ 正在转换为 GIF...")
    await convertVideoToGif(outputPath, gifPath)
    console.log(`✨ GIF 完成: ${gifPath}`)
  }
}

async function cmdConvert(args) {
  const [src, dest] = args
  if (!src || !dest) throw new Error("请提供源文件和目标文件路径\n\n" + HELP)

  console.log("🎞️ 正在转换为 GIF...")
  await convertVideoToGif(src, dest)
  console.log(`✨ GIF 完成: ${dest}`)
}

const commands = { download: cmdDownload, convert: cmdConvert }

async function main() {
  const [cmd, ...args] = process.argv.slice(2)

  if (!cmd || cmd === "help") {
    console.log(HELP)
    process.exit(0)
  }

  const fn = commands[cmd]
  if (!fn) {
    console.error(`❌ 未知命令: ${cmd}\n\n${HELP}`)
    process.exit(1)
  }

  try {
    await fn(args)
  } catch (err) {
    console.error("❌ 操作失败:", err.message)
    process.exit(1)
  }
}

main()
