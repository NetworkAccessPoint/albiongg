import { expect, it } from "vitest";
import { battleRivals } from "@/lib/albion/live-battles";

it("scores complete direct encounters once, separating partial logs and co-participants", () => {
  const event = { battle: "10", id: "1", killer: "Owls", victim: "Bears", expected: 3 };
  const result = battleRivals("owls", [
    event, event, { ...event, id: "2", victim: "BEARS" },
    { ...event, id: "3", killer: "Bears", victim: "Owls" },
    { ...event, battle: "9", id: "4", killer: "Bears", victim: "Owls" },
    { ...event, battle: "8", id: "5", killer: "Other", expected: 1 },
    { ...event, battle: "7", id: "6", victim: "Owls", expected: 1 },
  ]);
  expect(result).toMatchObject({ detailed: 4, complete: 3,
    opponents: [{ name: "Bears", fights: 2, kills: 2, deaths: 2,
      wins: 1, losses: 0, draws: 0, battles: ["10", "9"] }] });
});
