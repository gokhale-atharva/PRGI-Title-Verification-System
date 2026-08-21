from functools import lru_cache

from sentence_transformers import SentenceTransformer

from app.config import settings


@lru_cache(maxsize=1)
def get_model() -> SentenceTransformer:
    return SentenceTransformer(settings.embedding_model_name)


def embed_titles(titles: list[str], batch_size: int = 64) -> list[list[float]]:
    model = get_model()
    vectors = model.encode(
        titles,
        batch_size=batch_size,
        show_progress_bar=True,
        normalize_embeddings=True,
        convert_to_numpy=True,
    )
    return vectors.tolist()


def embed_title(title: str) -> list[float]:
    return embed_titles([title], batch_size=1)[0]
