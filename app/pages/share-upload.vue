<!-- app/pages/share-upload.vue -->
<template>
  <div>
    <p>{{ $t("shareUpload.receiving") }}</p>
  </div>
</template>

<script setup lang="ts">
const route = useRoute();
onMounted(() => {
  const id = String(route.query.id);
  sessionStorage.setItem("rideShare", /^[a-f0-9-]{36}$|^(invalid|large)$/.test(id) ? id : "failed");
  return navigateTo("/upload", { replace: true });
});
</script>
