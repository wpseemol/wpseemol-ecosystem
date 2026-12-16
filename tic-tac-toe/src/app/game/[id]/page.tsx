"use client";

import { useParams } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { Board } from "@/components/Board";
import { useAuth } from "@/components/AuthProvider";
import { FlairButton } from "@/components/FlairButton";
import { apiFetch } from "@/lib/auth";
import type { GameDto } from "@/lib/ttt";

export default function GamePage() {
  const { id } = useParams<{ id: string }>();
  const { user, loading } = useAuth();
  const [game, setGame] = useState<GameDto | null>(null);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    const data = await apiFetch<{ game: GameDto }>(`/v1/tictactoe/games/${id}`);
    setGame(data.game);
  }, [id]);

  useEffect(() => {
    if (!user || !id) return;
    void load().catch((e) =>
      setError(e instanceof Error ? e.message : "Failed to load game"),
    );
    const t = setInterval(() => {
      void load().catch(() => undefined);
    }, 1500);
    return () => clearInterval(t);
  }, [user, id, load]);

  async function move(index: number) {
    if (!game || game.status !== "active") return;
    try {
      const data = await apiFetch<{ game: GameDto }>(
        `/v1/tictactoe/games/${id}/move`,
        { method: "POST", body: JSON.stringify({ index }) },
      );
      setGame(data.game);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Move failed");
    }
  }

  if (loading) {
    return <p className="p-8 font-mono text-sm text-muted">Loading…</p>;
  }

  if (!user) {
    return (
      <div className="shell py-16 text-center">
        <p className="text-muted">Sign in to view this game.</p>
        <FlairButton
          href={`/login?next=${encodeURIComponent(`/game/${id}`)}`}
          variant="primary"
          className="mt-6"
        >
          Sign in
        </FlairButton>
      </div>
    );
  }

  if (!game) {
    return (
      <p className="p-8 font-mono text-sm text-muted">
        {error || "Loading board…"}
      </p>
    );
  }

  const myMark =
    game.playerX?.id === user.id ? "X" : game.playerO?.id === user.id ? "O" : null;
  const myTurn =
    game.status === "active" && myMark && game.turn === myMark && game.aiPlaysAs !== myMark;

  let statusLine = `Turn: ${game.turn}`;
  if (game.status === "waiting") statusLine = "Waiting for opponent…";
  if (game.status === "finished") {
    statusLine =
      game.winner === "draw"
        ? "Draw"
        : game.winner
          ? `${game.winner} wins`
          : "Finished";
  }

  return (
    <div className="shell py-10">
      <div className="mx-auto max-w-lg">
        <p className="font-mono text-2xs uppercase tracking-[0.18em] text-muted">
          {game.mode.replace("_", " ")}
        </p>
        <h1 className="mt-2 font-display text-3xl font-bold">{statusLine}</h1>
        <p className="mt-2 text-sm text-muted">
          X: {game.playerX?.name || game.playerX?.email || "—"} · O:{" "}
          {game.aiPlaysAs === "O"
            ? "AI"
            : game.playerO?.name || game.playerO?.email || "—"}
        </p>
        {error ? <p className="mt-3 text-sm text-danger">{error}</p> : null}
        <div className="mt-8">
          <Board
            board={game.board}
            disabled={!myTurn}
            highlightTurn={Boolean(myTurn)}
            onMove={(i) => void move(i)}
          />
        </div>
      </div>
    </div>
  );
}
