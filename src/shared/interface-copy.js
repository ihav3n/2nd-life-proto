export const brandName = 'Э́мси';

const shortWords = /(?<![\p{L}\p{N}])(в|во|к|ко|с|со|у|о|об|обо|на|по|за|до|из|от|над|под|без|для|при|про|через|между|перед|и|а|но|не|ни) +(?=\S)/giu;

export function interfaceCopy(text) {
  return text.replace(/(?<!\.)\.$/u, '').replace(shortWords, '$1\u00a0');
}
