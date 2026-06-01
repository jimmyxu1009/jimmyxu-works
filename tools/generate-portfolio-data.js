const fs = require("fs");
const path = require("path");

const sourceRoot = "C:\\Users\\17791\\Desktop\\AI创作\\作品集";
const outputPath = path.join(__dirname, "..", "portfolio-data.js");

function readText(filePath) {
  return fs.existsSync(filePath) ? fs.readFileSync(filePath, "utf8").trim() : "";
}

function listPngs(dir) {
  return fs.readdirSync(dir)
    .filter((name) => name.toLowerCase().endsWith(".png"))
    .sort((a, b) => a.localeCompare(b, "zh-CN"));
}

function stripExt(name) {
  return name.replace(/\.[^.]+$/, "");
}

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function parseColonSections(text) {
  const sections = {};
  const pattern = /^(.+?)：\s*$/gm;
  const matches = [...text.matchAll(pattern)];

  matches.forEach((match, index) => {
    const title = match[1].trim();
    const start = match.index + match[0].length;
    const end = matches[index + 1] ? matches[index + 1].index : text.length;
    sections[title] = text.slice(start, end).trim();
  });

  return sections;
}

function titleBase(name) {
  return stripExt(name).replace(/[0-9]+$/, "").replace(/-$/, "").trim();
}

function promptByLooseTitle(sections, title) {
  if (sections[title]) return sections[title];
  const hit = Object.keys(sections).find((key) => title.includes(key) || key.includes(title));
  return hit ? sections[hit] : "";
}

function extractCharacterPrompt(text, character) {
  const escaped = escapeRegex(character);
  const titlePattern = new RegExp(`(^|\\n)(?:#{1,4}\\s*)?(?:\\d+\\.\\s*)?(?:[^\\n：:]*?${escaped}[^\\n：:]*?)(?:：|:|（[^\\n]*?）：|的\\s*[^\\n：:]*?：)`, "m");
  const match = text.match(titlePattern);
  if (!match || match.index === undefined) return "";

  const start = match.index + match[0].length;
  const rest = text.slice(start);
  const nextTitle = rest.search(/\n(?:#{1,4}\s*)?(?:\d+\.\s*)?[\u4e00-\u9fa5A-Za-z0-9 ·（）()]+(?:：|:)\s*\n?/);
  const sceneSection = rest.search(/\n\s*\n\s*[\u4e00-\u9fa5A-Za-z0-9 ·]+阵营场景图/);
  const stops = [nextTitle, sceneSection].filter((index) => index >= 0);
  const end = stops.length ? Math.min(...stops) : -1;
  return (end >= 0 ? rest.slice(0, end) : rest).trim();
}

function detectWorkType(name) {
  if (name.includes("三维图")) return "三维图";
  if (name.includes("三视图")) return "三视图";
  if (name.includes("资料卡")) return "角色资料卡";
  return "场景图";
}

function characterFromFile(name) {
  return stripExt(name).replace(/三维图|三视图|资料卡/g, "").trim();
}

function descriptionForAncient(title) {
  return `${title}，AI 生成的古风东方视觉作品，适合展示人物气质、光影氛围、服饰细节和东方幻想审美。`;
}

function descriptionForModern(title) {
  return `${title}，AI 生成的写实影像作品，突出真实摄影感、人物质感、光影层次和生活化氛围。`;
}

function descriptionForGame(faction, character, type) {
  if (type === "三维图") {
    return `${faction}阵营角色“${character}”的三维图，用于展示角色造型、服装结构、材质细节和建模参考。`;
  }
  if (type === "三视图") {
    return `${faction}阵营角色“${character}”的三视图，用于展示正面、侧面、背面设定与角色结构一致性。`;
  }
  if (type === "角色资料卡") {
    return `${faction}阵营角色“${character}”的角色资料卡，包含角色视图、服装拆解、装备设定、色板与世界观信息。`;
  }
  return `${faction}阵营的场景设定图，用于展示世界观空间、建筑氛围和阵营视觉基调。`;
}

function uniqueTags(tags) {
  return [...new Set(tags.filter(Boolean))];
}

function ancientTags(title) {
  const tags = ["古风东方", "国风人像", "东方幻想", "女性角色", "古装", "AI生成", "视觉案例"];
  if (title.includes("持扇")) tags.push("持扇", "庭院", "光影写真", "温柔");
  if (title.includes("提灯")) tags.push("提灯", "江南", "雨后", "清冷");
  if (title.includes("水墨")) tags.push("水墨", "花海", "国风插画", "梦幻");
  if (title.includes("银发")) tags.push("银发少女", "庭院水榭", "清雅", "横版构图");
  if (title.includes("妖艳")) tags.push("妖女", "莲池", "神秘", "梦幻");
  if (title.includes("帝姬") || title.includes("皇朝") || title.includes("公主")) tags.push("宫廷", "公主", "华服", "权贵感");
  if (title.includes("仙女") || title.includes("仙子")) tags.push("仙子", "空灵", "神话感", "幻想角色");
  if (title.includes("江上") || title.includes("弹琴")) tags.push("月夜", "江面", "古筝", "场景氛围");
  if (title.includes("红衣") || title.includes("女侠")) tags.push("女侠", "武侠", "战斗", "雨景");
  if (title.includes("花丛") || title.includes("华服")) tags.push("花海", "华服", "治愈系", "光影");
  return uniqueTags(tags);
}

function modernTags(title) {
  return uniqueTags(["写实影像", "真实摄影感", "人像", "银发少女", "室内光影", "胶片感", "柔焦", "梦幻", "AI生成"]);
}

function gameTags(faction, character, type) {
  const tags = ["游戏美术", faction, character, type, "角色设定", "东方幻想", "AI生成"];
  if (type === "三维图") tags.push("3D角色", "建模参考", "全身展示");
  if (type === "三视图") tags.push("正侧背", "结构设定", "建模参考");
  if (type === "角色资料卡") tags.push("资料卡", "服装拆解", "装备设定", "色板");
  if (type === "场景图") tags.push("场景设定", "世界观", "环境概念");
  if (faction === "银阙幽庭") tags.push("清冷", "霜月", "银灰", "玄黑", "神秘", "宿命感");
  if (faction === "炽曜天阙") tags.push("赤金", "太阳", "神火", "荣耀", "神圣", "威严");
  return uniqueTags(tags);
}

const ancientDir = path.join(sourceRoot, "古风");
const modernDir = path.join(sourceRoot, "现代");
const gameDir = path.join(sourceRoot, "游戏");
const ancientPrompts = parseColonSections(readText(path.join(ancientDir, "生成所用提示词.txt")));
const modernPrompt = readText(path.join(modernDir, "提示词.txt"));
const rolePromptText = readText(path.join(gameDir, "角色名和定位.txt"));

let id = 1;
const works = [];

for (const file of listPngs(ancientDir)) {
  const title = titleBase(file);
  const promptTitle = titleBase(file);
  works.push({
    id: id++,
    title,
    image: `images/portfolio/古风/${file}`,
    category: "古风东方",
    description: descriptionForAncient(title),
    tags: ancientTags(title),
    prompt: promptByLooseTitle(ancientPrompts, promptTitle) || "该作品提示词可在古风目录的生成所用提示词.txt 中补充。"
  });
}

for (const file of listPngs(modernDir)) {
  const title = stripExt(file) === "6" ? "银发少女写实影像" : stripExt(file);
  works.push({
    id: id++,
    title,
    image: `images/portfolio/现代/${file}`,
    category: "写实影像",
    description: descriptionForModern(title),
    tags: modernTags(title),
    prompt: modernPrompt
  });
}

const gameFactions = fs.readdirSync(gameDir)
  .filter((name) => fs.statSync(path.join(gameDir, name)).isDirectory())
  .sort((a, b) => a.localeCompare(b, "zh-CN"))
  .map((faction) => {
    const factionDir = path.join(gameDir, faction);
    const factionText = readText(path.join(factionDir, "提示词.txt"));
    const commonCardPrompt = (factionText.match(/角色资料卡通用提示词：([\s\S]*?)(?=\n\n\S|$)/) || [])[1]?.trim() || "";
    const images = listPngs(factionDir);
    const characterMap = new Map();

    for (const file of images) {
      const character = characterFromFile(file);
      const type = detectWorkType(file);
      const characterPrompt = extractCharacterPrompt(factionText, character)
        || extractCharacterPrompt(rolePromptText, character)
        || factionText;
      const promptParts = [characterPrompt];

      if (type === "角色资料卡" && commonCardPrompt) {
        promptParts.push(`资料卡通用要求：\n${commonCardPrompt}`);
      }

      const work = {
        id: id++,
        title: `${faction} · ${character} · ${type}`,
        image: `images/portfolio/游戏/${faction}/${file}`,
        category: "游戏美术",
        series: faction,
        character,
        workType: type,
        description: descriptionForGame(faction, character, type),
        tags: gameTags(faction, character, type),
        prompt: promptParts.join("\n\n")
      };

      works.push(work);

      if (!characterMap.has(character)) {
        characterMap.set(character, {
          name: character,
          role: "",
          description: `${faction}阵营角色“${character}”，当前已整理三维图、三视图与角色资料卡，后续可继续添加场景图或装备设定。`,
          works: []
        });
      }

      characterMap.get(character).works.push(work.id);
    }

    const coverId = [...characterMap.values()][0]?.works[0];
    const coverWork = works.find((work) => work.id === coverId);

    return {
      id: faction,
      name: faction,
      category: "游戏美术",
      cover: coverWork?.image || "",
      description: `${faction}是游戏美术方向的阵营设定资料卡，收录该阵营角色三维图、三视图、角色资料卡，并预留后续场景图扩展。`,
      prompt: factionText,
      characters: [...characterMap.values()]
    };
  });

const output = `// This file is generated by tools/generate-portfolio-data.js.\nwindow.portfolioWorks = ${JSON.stringify(works, null, 2)};\nwindow.gameFactions = ${JSON.stringify(gameFactions, null, 2)};\n`;

fs.writeFileSync(outputPath, output, "utf8");
console.log(`Generated ${works.length} works and ${gameFactions.length} factions.`);
