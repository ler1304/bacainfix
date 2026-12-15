"use client";

import { useEffect, useState } from "react";
import { getAvailableModels } from "../../services/api";
import { DEFAULT_CHAT_MODEL } from "../../lib/models";

export type ModelOption = { id: string; name: string };

/** Daftar model chat dari /api/ai/models. Kosong sampai selesai dimuat. */
export function useModels() {
  const [models, setModels] = useState<ModelOption[]>([]);
  const [model, setModel] = useState(DEFAULT_CHAT_MODEL);

  useEffect(() => {
    getAvailableModels()
      .then((list: ModelOption[]) => {
        setModels(list);
        if (list.length && !list.some((m) => m.id === DEFAULT_CHAT_MODEL)) setModel(list[0].id);
      })
      .catch(() => setModels([]));
  }, []);

  return { models, model, setModel };
}
