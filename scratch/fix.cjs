const fs = require('fs');
let code = fs.readFileSync('src/pages/ChannelConnection.tsx', 'utf-8');

// 1. Update modalSteps
code = code.replace(
  `const modalSteps = [
  ['Requirements', 'Confirm access'],
  ['Connect', 'Facebook or manual'],
  ['Profile', 'Public details'],
  ['Ready', 'Finish setup'],
] as const;`,
  `const modalSteps = [
  ['Connect', 'Facebook or manual'],
  ['Profile', 'Public details'],
  ['Ready', 'Finish setup'],
] as const;`
);

// 2. Update totalSteps
code = code.replace('const totalSteps = 4;', 'const totalSteps = 3;');

// 3. Remove hasAdmin and has2FADisabled
code = code.replace('  const [hasAdmin, setHasAdmin] = useState<boolean | null>(null);\n', '');
code = code.replace('  const [has2FADisabled, setHas2FADisabled] = useState<boolean | null>(null);\n', '');
code = code.replace('  const requirementsReady = hasAdmin === true && has2FADisabled !== null;\n', '');
code = code.replace('    setHasAdmin(null);\n', '');
code = code.replace('    setHas2FADisabled(null);\n', '');

// 4. Update state logic
code = code.replace('setStep(3);', 'setStep(2);'); // in activateSenderWithGeneratedPin
code = code.replace('setStep(4);', 'setStep(3);'); // in handleSaveBusinessProfile

// 5. Remove SetupStepRows
code = code.replace(
  `<SetupStepRow
                index={1}
                title="Confirm Meta access"
                description="Admin access and migration readiness."
                isComplete={existingChannel !== null}
                isActive={!existingChannel}
              />
              <SetupStepRow
                index={2}`,
  `<SetupStepRow
                index={1}`
);
code = code.replace('index={3}', 'index={2}');

// 6. Fix step rendering logic
code = code.replace('{step === 3 ? (', '{step === 2 ? (');
code = code.replace('{step === 4 ? (', '{step === 3 ? (');

// 7. Remove modal step 1 content completely
const step1Start = code.indexOf('{step === 1 ? (');
const step2Start = code.indexOf('{step === 2 ? (');
if (step1Start !== -1 && step2Start !== -1) {
  code = code.substring(0, step1Start) + '{step === 1 ? (' + code.substring(step2Start + '{step === 2 ? ('.length);
}

// 8. Fix keys and setSteps
code = code.replace('key="step2"', 'key="step1"');
code = code.replace('key="step3"', 'key="step2"');
code = code.replace('key="step4"', 'key="step3"');
code = code.replace(/onClick=\{\(\) => setStep\(2\)\}/g, 'onClick={() => setStep(1)}');
code = code.replace(/onClick=\{\(\) => setStep\(3\)\}/g, 'onClick={() => setStep(2)}');
code = code.replace(/onClick=\{\(\) => setStep\(4\)\}/g, 'onClick={() => setStep(3)}');

fs.writeFileSync('src/pages/ChannelConnection.tsx', code);
console.log('Done');
