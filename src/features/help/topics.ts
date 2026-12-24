import { api } from "@/lib/api";

type Article = {
    topic: string;
    slug: string;
    keywords: string;
    markdown: string;
};

export type Guide = ReturnType<typeof readGuide>;

function readGuide({ topic, slug, keywords, markdown }: Article) {
    const [heading, summary, ...sections] = markdown.trim().split(/\r?\n\r?\n/);
    const title = heading.replace(/^# /, "");
    const body = sections.join("\n\n");
    const text = body
        .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
        .replace(/[*#`>]/g, "");

    return { topic, slug, title, summary, body, keywords, text };
}

export async function loadGuides(path: string) {
    const articles = await api<Article[]>(path);
    return articles.map(readGuide);
}

function normalize(text: string) {
    return text
        .toLowerCase()
        .replace(/[’']/g, "")
        .replace(/[^a-z0-9]+/g, " ")
        .trim();
}

export function searchGuides(guides: Guide[], query: string) {
    const words = normalize(query).split(" ").filter(Boolean);
    const meaningful = words.filter(
        (word) =>
            ![
                "how",
                "do",
                "i",
                "can",
                "my",
                "to",
                "a",
                "the",
                "is",
                "an",
                "why",
                "where",
            ].includes(word),
    );
    const terms = meaningful.length ? meaningful : words;

    return guides
        .flatMap((guide) => {
            const { title, keywords, summary, topic, text } = guide;
            const fields = [title, keywords, summary, topic, text].map(
                normalize,
            );
            let score = 0;
            for (const word of terms) {
                const index = fields.findIndex((field) => field.includes(word));
                if (index < 0) return [];
                score += [10, 7, 5, 3, 1][index];
            }
            const excerpt = text
                .split("\n")
                .find(
                    (line) =>
                        line.length > 42 &&
                        terms.length &&
                        terms.every((term) => normalize(line).includes(term)),
                );
            return [
                {
                    guide,
                    score,
                    excerpt: excerpt?.replace(/^(- |\d+\. )/, "") ?? summary,
                },
            ];
        })
        .sort((a, b) => b.score - a.score);
}
