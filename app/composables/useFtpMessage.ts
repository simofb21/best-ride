export function useFtpMessage(wkg: Ref<number | null>) {
  const { t, locale } = useI18n();
  return computed(() => {
    const value = wkg.value;
    if (value == null) return "";
    const tier = FTP_TIERS.find(min => value >= min);
    if (tier == null) return "";
    const gap = (7 - value).toLocaleString(locale.value, {
      minimumFractionDigits: 1,
      maximumFractionDigits: 1,
    });
    return t(`ftpMessages.${tier}`, { gap });
  });
}
