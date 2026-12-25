import { join, resolve } from "node:path";
import { promises } from "node:fs";
import { unlink } from "node:fs/promises";
import { spawn } from "node:child_process";

//unlink
function parseBoolean(str) {
  if (str === "true") return true;
  if (str === "false") return false;
  if (str === undefined) return str;
  // Handle cases where the string is neither 'true' nor 'false'
  throw new Error("Invalid boolean string");
}

function getVideoPath() {
  return resolve("./videos") + "/";
}

const fileExists = async (path) => !!(await promises.stat(path).catch(() => false));

async function deleteFile(path) {
  // check if file exists
  if (await fileExists(path)) {
    try {
      await unlink(path.toString());
      console.log(`successfully deleted ${path}`);
    } catch (error) {
      console.error("there was an error:", error.message);
    }
  } else {
    console.warn(`file ${path} does not exist`);
  }
}

async function runCommand(command, args, result) {
  return await new Promise((success, reject) => {
    const cmd = spawn(command, args);
    const stdout = cmd.stdout;

    stdout.on("data", (data) => console.log(data + `\t [${result}]`));

    cmd.on("error", reject);
    cmd.on("close", (code, signal) => {
      if (code === 0) {
        console.log(`finished: ${command} ${args}`);
        success(result);
      } else {
        reject(new Error(`${command} failed with ${signal ? `signal ${signal}` : `exit code ${code}`}`));
      }
    });
  });
}

const sleep = (milliseconds) => {
  return new Promise((success) => setTimeout(success, milliseconds));
};

function getKeyPath(filename) {
  return join(getVideoPath(), "/keys/", filename + ".json");
}

function generateFileName(episodeData) {
  const { series, title, programKey, season } = episodeData;
  const seasonNumber = parseInt(season.replace(/^Seizoen\s+/i, ""), 10);
  const episodeNumber = parseInt(programKey.replace(/^Afl\.\s*/i, "").split(/[•.]/)[0], 10);
  if (!Number.isFinite(seasonNumber) || !Number.isFinite(episodeNumber)) {
    throw new Error(`Could not determine season/episode number for ${series} - ${title}`);
  }
  return `${series} - S${String(seasonNumber).padStart(2, "0")}E${String(episodeNumber).padStart(2, "0")} - ${title}`
    .replace(/[/\\?%*:|"<>]/g, "#");
}

export { deleteFile, fileExists, generateFileName, getKeyPath, getVideoPath, parseBoolean, runCommand, sleep };
