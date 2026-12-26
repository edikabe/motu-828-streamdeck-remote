import streamDeck from '@elgato/streamdeck';
import { run } from './plugin.ts';

run().catch(error => {
  streamDeck.logger.error(String(error));
  process.exitCode = 1;
});
