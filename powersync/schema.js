// PowerSync client schema foundation. Configure a PowerSync Service and connector
// before importing this schema into a live client application.
import { Schema, Table, column } from "@powersync/web";

const profiles = new Table({
  display_name: column.text,
  created_at: column.text
});

const matches = new Table({
  room_code: column.text,
  status: column.text,
  winner_id: column.text,
  rounds_played: column.integer,
  created_at: column.text,
  finished_at: column.text
});

const matchPlayers = new Table({
  match_id: column.text,
  player_id: column.text,
  score: column.integer
});

export const AppSchema = new Schema({
  profiles,
  matches,
  match_players: matchPlayers
});
