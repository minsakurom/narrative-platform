import { useEffect, useState } from "react";
import { characterInitials, characterPortraitUrl } from "../views/characterVisual";

export function CharacterPortrait({
  character,
  size = "md",
}: {
  readonly character: { readonly name: string; readonly metadata: Readonly<Record<string, unknown>> };
  readonly size?: "sm" | "md" | "lg";
}) {
  const url = characterPortraitUrl(character);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [url]);

  const showImage = url !== null && !failed;

  return (
    <span
      className="character-portrait"
      data-size={size}
      data-has-image={showImage ? "true" : undefined}
      aria-hidden="true"
    >
      {showImage ? (
        <img
          src={url}
          alt=""
          loading="lazy"
          referrerPolicy="no-referrer"
          onError={() => setFailed(true)}
        />
      ) : (
        <span className="character-portrait__monogram">{characterInitials(character.name)}</span>
      )}
    </span>
  );
}
