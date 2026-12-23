<script setup lang="ts">
import { ref } from 'vue'

defineProps<{
  id: string
  label: string
  autocomplete: 'current-password' | 'new-password'
  minlength?: number
  maxlength?: number
  describedby?: string
}>()

const password = defineModel<string>({ required: true })
const visible = ref(false)
</script>

<template>
  <div class="auth-field">
    <label :for="id">{{ label }}</label>
    <div class="password-control">
      <input
        :id="id"
        v-model="password"
        :name="id"
        :type="visible ? 'text' : 'password'"
        :autocomplete="autocomplete"
        :minlength="minlength"
        :maxlength="maxlength"
        :aria-describedby="describedby"
        autocapitalize="none"
        autocorrect="off"
        spellcheck="false"
        required
      />
      <button
        type="button"
        class="password-toggle"
        :aria-controls="id"
        :aria-label="(visible ? 'Hide ' : 'Show ') + label.toLowerCase()"
        @click="visible = !visible"
      >
        <svg
          aria-hidden="true" width="21" height="21" viewBox="0 0 24 24"
          fill="none" stroke="currentColor" stroke-width="1.7"
          stroke-linecap="round" stroke-linejoin="round"
        >
          <template v-if="visible">
            <path d="M3 3l18 18M9.5 5.9Q10.7 5.5 12 5.5c4.6 0 8 3.6 10 6.5q-1 1.6-2.8 3.3M16 17.5q-2 .99-4 1C7.4 18.5 4 15 2 12q1.6-2.5 4-4.2" />
            <path d="M9.8 9.8a3.1 3.1 0 0 0 4.4 4.4" />
          </template>
          <template v-else>
            <path d="M2 12c2-3 5.4-6.5 10-6.5S20 9 22 12c-2 3-5.4 6.5-10 6.5S4 15 2 12Z" />
            <circle cx="12" cy="12" r="3.1" />
          </template>
        </svg>
      </button>
    </div>
  </div>
</template>

<style scoped>
.password-control {
  position: relative;
}

.auth-field .password-control input {
  padding-inline-end: 3rem;
}

.password-control input::-ms-reveal {
  display: none;
}

.password-toggle {
  position: absolute;
  inset-inline-end: 2px;
  top: 50%;
  transform: translateY(-50%);
  display: grid;
  place-items: center;
  width: 44px;
  height: 44px;
  padding: 0;
  border: 0;
  border-radius: 50%;
  color: inherit;
  background: transparent;
  cursor: pointer;
}

.password-toggle:hover {
  background: color-mix(in srgb, currentColor 8%, transparent);
}

.password-toggle:focus-visible {
  outline: 2px solid currentColor;
  outline-offset: -5px;
}
</style>
