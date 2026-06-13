import { Client, GatewayIntentBits, Events, REST, Routes, SlashCommandBuilder, EmbedBuilder } from "discord.js";
import { status } from "minecraft-server-util";

const MINECRAFT_HOST = "got-know.gl.joinmc.link";
const SERVER_NAME = "DZ MC";
const TOKEN = process.env.DISCORD_BOT_TOKEN;

if (!TOKEN) { console.error("DISCORD_BOT_TOKEN is required"); process.exit(1); }

const commands = [
  new SlashCommandBuilder().setName("ip").setDescription("يعرض IP السيرفر"),
  new SlashCommandBuilder().setName("setup-status").setDescription("ينشئ رسالة ستاتس وتتحدث كل دقيقة"),
];

let statusChannelId = null;
let statusMessageId = null;

async function fetchServerStatus() {
  try {
    const res = await status(MINECRAFT_HOST, 25565, { timeout: 5000 });
    return { online: true, players: res.players.online, maxPlayers: res.players.max };
  } catch { return { online: false, players: 0, maxPlayers: 0 }; }
}

function buildEmbed(data) {
  const timeStr = new Date().toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit", hour12: true, timeZone: "Asia/Riyadh" });
  return new EmbedBuilder()
    .setTitle("📊 Server Status")
    .setColor(data.online ? 0x57f287 : 0xed4245)
    .setDescription(`**Java**\nIP: \`${MINECRAFT_HOST}\`\n\n${data.online ? "🟢 Status: Online" : "🔴 Status: Offline"}\n👥 Players: ${data.online ? `${data.players} / ${data.maxPlayers}` : "0 / 0"}`)
    .setFooter({ text: `${SERVER_NAME} | Today at ${timeStr}` });
}

const payload = TOKEN.split(".")[0];
const clientId = Buffer.from(payload, "base64").toString("utf8");
const rest = new REST().setToken(TOKEN);
const client = new Client({ intents: [GatewayIntentBits.Guilds] });

client.once(Events.ClientReady, async (c) => {
  console.log(`✅ Bot ready: ${c.user.tag}`);
  for (const guild of c.guilds.cache.values()) {
    await rest.put(Routes.applicationGuildCommands(clientId, guild.id), { body: commands.map(cmd => cmd.toJSON()) });
    console.log(`Commands registered: ${guild.name}`);
  }
  setInterval(async () => {
    if (!statusChannelId || !statusMessageId) return;
    try {
      const channel = await client.channels.fetch(statusChannelId);
      const message = await channel.messages.fetch(statusMessageId);
      await message.edit({ embeds: [buildEmbed(await fetchServerStatus())] });
    } catch (e) { console.error("Update failed:", e.message); }
  }, 60_000);
});

client.on(Events.GuildCreate, async (guild) => {
  await rest.put(Routes.applicationGuildCommands(clientId, guild.id), { body: commands.map(cmd => cmd.toJSON()) });
});

client.on(Events.InteractionCreate, async (interaction) => {
  if (!interaction.isChatInputCommand()) return;
  if (interaction.commandName === "ip") {
    await interaction.reply(`IP: \`${MINECRAFT_HOST}\``);
  }
  if (interaction.commandName === "setup-status") {
    await interaction.deferReply({ ephemeral: true });
    try {
      const channel = await client.channels.fetch(interaction.channelId);
      const message = await channel.send({ embeds: [buildEmbed(await fetchServerStatus())] });
      statusChannelId = channel.id;
      statusMessageId = message.id;
      await interaction.editReply("✅ تم إنشاء رسالة الستاتس!");
    } catch (e) {
      await interaction.editReply("❌ تأكد إن البوت عنده صلاحية إرسال رسائل.").catch(() => {});
    }
  }
});

client.login(TOKEN);
