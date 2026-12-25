import fugConfig from '@fug/config/eslint';
import nextVitals from 'eslint-config-next/core-web-vitals';

const config = [...nextVitals, ...fugConfig];

export default config;
