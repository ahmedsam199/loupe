import { existsSync, realpathSync } from 'fs'
import { extname, resolve } from 'path'
import { pathInside, resolveInside } from './paths'

// What Claude may ask the user to let it run. These rules come before the question, so a
// harmful command never becomes something the user can allow by mistake. They are not a sandbox:
// a test the user allows can still do anything its code does.

export interface CommandInput {
  program: string
  args: string[]
  folder: string
}

type Check = (args: string[], cwd: string) => string[]

// Shells give these a meaning of their own, even inside quotes. Without them, a command is
// always one program with plain arguments: nothing can be chained, piped or redirected.
const UNSAFE_CHARACTERS = /["'`$%^&|<>!;*?\r\n\0]/
const PLAIN = /^[\w@+=:,./\\-]+$/

const BLOCKED_OPTIONS =
  /^--?(fix|fix-type|write|force|global|g|update|updatesnapshot|update-snapshots?|delete|apply|apply-unsafe|unsafe|output-file)$/i
const BLOCKED_WORDS =
  /^(deploy|publish|unpublish|release|production|prod|reset|drop|seed|seeder|migrate|migration|migrations|clean|flush|wipe|fresh|delete|destroy|truncate|remove|uninstall|push|fix|login|logout)$/i
// Files and test names that may contain those words.
const TEST_FILE = /\.(test|spec|cy)\.|_test\.|(^|[\\/])(test_|(tests?|specs?|__tests__|e2e)[\\/])/i
const TEST_FILTERS = ['-t', '-k', '-run', '--grep', '--filter', '--testNamePattern']

// Tools that check a project, and don't need to be told which part of them is safe.
const CHECKERS = [
  'vitest',
  'jest',
  'mocha',
  'ava',
  'playwright',
  'cypress',
  'tsc',
  'vue-tsc',
  'eslint',
  'prettier',
  'biome',
  'nyc',
  'c8'
]
const PYTHON_MODULES = ['pytest', 'unittest', 'mypy', 'ruff', 'flake8', 'coverage']

function oneOf(value: string | undefined, allowed: string[], after: string): void {
  if (value === undefined || !allowed.includes(value)) {
    throw new Error(`"${after}" must be followed by one of: ${allowed.join(', ')}.`)
  }
}

function subcommands(program: string, allowed: string[]): Check {
  return (args) => {
    oneOf(args[0], allowed, program)
    // Naming a package would add it to the project.
    if (['install', 'ci'].includes(args[0]) && args.slice(1).some((arg) => !arg.startsWith('-'))) {
      throw new Error('Only packages the project already lists can be installed.')
    }
    return args
  }
}

// Runs a file of the project. Code written on the command line is not allowed, because it
// can't be reviewed in the project.
function projectFile(program: string, extensions: string[], options: string[]): Check {
  return (args, cwd) => {
    const [first] = args
    if (options.includes(first)) {
      if (args.slice(1).some((arg) => arg.startsWith('-') && !arg.startsWith('--test'))) {
        throw new Error(`Options can't be added to "${program} ${first}".`)
      }
      return args
    }
    const isFile = first !== undefined && !first.startsWith('-') && existsSync(resolve(cwd, first))
    if (!isFile || !extensions.includes(extname(first).toLowerCase())) {
      throw new Error(
        `"${program}" must be followed by a file of the project (${extensions.join(', ')}) or one of: ${options.join(', ')}.`
      )
    }
    return args
  }
}

const node = projectFile(
  'node',
  ['.js', '.mjs', '.cjs', '.ts', '.mts', '.cts'],
  ['--version', '--check', '--test']
)
const pythonFile = projectFile('python', ['.py'], ['--version'])

function python(args: string[], cwd: string): string[] {
  if (args[0] === '-m') {
    oneOf(args[1], PYTHON_MODULES, 'python -m')
    return args
  }
  if (/^manage\.py$/i.test(args[0] ?? '')) {
    oneOf(args[1], ['test', 'check', 'showmigrations'], 'manage.py')
  }
  return pythonFile(args, cwd)
}

const phpFile = projectFile('php', ['.php', ''], ['--version'])

function php(args: string[], cwd: string): string[] {
  if (args[0] === 'artisan') oneOf(args[1], ['test', 'about', 'route:list'], 'artisan')
  return phpFile(args, cwd)
}

// --no: only what the project has installed, never a download.
function npx(args: string[]): string[] {
  oneOf(args[0], CHECKERS, 'npx')
  // Short for update, write and output file.
  const changesFiles = args.find((arg) => /^-[uwo]/.test(arg))
  if (changesFiles) throw new Error(`${changesFiles} is not allowed, because it changes files.`)
  return ['--no', ...args]
}

const packages = ['ls', 'list', 'outdated', 'audit', 'why', 'install', 'ci']
const anything: Check = (args) => args

const PROGRAMS: Record<string, Check> = {
  node,
  npx,
  npm: subcommands('npm', [...packages, 'explain', 'view']),
  pnpm: subcommands('pnpm', packages),
  yarn: subcommands('yarn', packages),
  bun: subcommands('bun', ['test', 'install', 'outdated']),
  python,
  python3: python,
  py: python,
  pytest: anything,
  mypy: anything,
  ruff: subcommands('ruff', ['check']),
  flake8: anything,
  php,
  composer: subcommands('composer', ['show', 'outdated', 'audit', 'validate', 'install']),
  go: subcommands('go', ['test', 'vet', 'build', 'list', 'version']),
  cargo: subcommands('cargo', ['test', 'check', 'clippy', 'build', 'bench', 'tree']),
  dotnet: subcommands('dotnet', ['test', 'build', 'list'])
}

export const PROGRAM_NAMES = Object.keys(PROGRAMS)

function checkArgument(arg: string, previous: string | undefined, root: string, cwd: string): void {
  // Such as --fix=true or --config=../other.
  const [option, ...rest] = arg.split('=')
  const value = arg.startsWith('-') ? rest.join('=') : arg
  if (BLOCKED_OPTIONS.test(option)) {
    throw new Error(`${option} is not allowed, because it changes files or skips a safety check.`)
  }

  // Splits db:reset, reset-db and resetDb into words.
  const words = arg.replace(/([a-z])([A-Z])/g, '$1 $2').split(/[^a-zA-Z]+/)
  const blocked = words.find((word) => BLOCKED_WORDS.test(word))
  const isTest = TEST_FILE.test(arg) || TEST_FILTERS.includes(previous ?? '')
  if (blocked && !isTest) {
    throw new Error(`"${arg}" is not allowed, because "${blocked}" can change or publish data.`)
  }

  const target = resolve(cwd, value)
  const real = existsSync(target) ? realpathSync(target) : target
  const hidesPath = arg.startsWith('-') && !arg.includes('=') && /\.\.|[a-z]:[\\/]/i.test(arg)
  if (value.startsWith('~') || hidesPath || pathInside(root, real) === null) {
    throw new Error(`"${arg}" points outside the project.`)
  }
}

function quote(arg: string): string {
  return PLAIN.test(arg) ? arg : `"${arg}"`
}

// Returns the command as a line for the shell. Throws, saying why, if it may not be run.
export function checkCommand(
  directory: string,
  { program, args, folder }: CommandInput
): { cwd: string; line: string } {
  if (!Object.hasOwn(PROGRAMS, program)) {
    throw new Error(`"${program}" can't be run. Programs you can run: ${PROGRAM_NAMES.join(', ')}.`)
  }
  for (const arg of args) {
    // A backslash at the end would escape the closing quote; elsewhere it is a Windows path.
    const badSlash = process.platform === 'win32' ? arg.endsWith('\\') : arg.includes('\\')
    if (arg === '' || badSlash || UNSAFE_CHARACTERS.test(arg)) {
      throw new Error(
        `The argument ${JSON.stringify(arg)} is empty or has characters that are special to a shell. Commands can't be chained, piped or redirected.`
      )
    }
  }

  const cwd = resolveInside(directory, folder)
  const root = realpathSync(directory)
  args.forEach((arg, index) => checkArgument(arg, args[index - 1], root, cwd))
  return { cwd, line: [program, ...PROGRAMS[program](args, cwd).map(quote)].join(' ') }
}
