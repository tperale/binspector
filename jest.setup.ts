import * as fs from 'node:fs'
import { binread, binwrite, BinaryReader, BinaryCursorEndianness } from './src/index'

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace jest {
    interface Matchers<R> {
      toBeEqualArrayBuffer (expected: ArrayBufferLike | ArrayBufferView): R
      toBinReadAs (ObjectDefinition: any, expected: object, opts?: BinaryTestOptions): R
      toBinReadWriteAs (ObjectDefinition: any, opts?: BinaryTestOptions): R
    }
  }
}

function equalArrayBuffer (buf1: ArrayBufferLike | ArrayBufferView, buf2: ArrayBufferLike | ArrayBufferView) {
  const arr1 = ArrayBuffer.isView(buf1)
    ? new Uint8Array(buf1.buffer.slice(buf1.byteOffset, buf1.byteOffset + buf1.byteLength))
    : new Uint8Array(buf1)
  const arr2 = ArrayBuffer.isView(buf2)
    ? new Uint8Array(buf2.buffer.slice(buf2.byteOffset, buf2.byteOffset + buf2.byteLength))
    : new Uint8Array(buf2)

  if (arr1.byteLength !== arr2.byteLength) {
    return {
      message: () => `Buffer length not matching ${arr1.byteLength} !== ${arr2.byteLength} | ${arr1} !== ${arr2}`,
      pass: false
    }
  }

  for (let i = 0; i != arr1.byteLength; i++) {
    if (arr1[i] !== arr2[i]) return {
      message: () => `Buffer not matching '${arr1[i]} !== ${arr2[i]}' at position ${i}`,
      pass: false
    }
  }

  return {
    message: () => `Matching buffers`,
    pass: true
  }
}

interface BinaryTestOptions {
  endian?: BinaryCursorEndianness
  ctx?: object
  args?: any[]
}

type TestInput = number[] | ArrayBufferLike | ArrayBufferView | string

function toBytes (input: TestInput): Uint8Array {
  if (typeof input === 'string') {
    return fs.readFileSync(input)
  } else if (ArrayBuffer.isView(input)) {
    return new Uint8Array(input.buffer, input.byteOffset, input.byteLength)
  } else if (Array.isArray(input)) {
    return new Uint8Array(input)
  } else {
    return new Uint8Array(input)
  }
}

expect.extend({
  toBeEqualArrayBuffer (arr1: ArrayBufferLike | ArrayBufferView, arr2: ArrayBufferLike | ArrayBufferView) {
    return equalArrayBuffer(arr1, arr2)
  },
  toBinReadAs (input: TestInput, ObjectDefinition: any, expected: object, opts: BinaryTestOptions = {}) {
    const data = toBytes(input)
    const { endian = BinaryCursorEndianness.BigEndian, ctx = {}, args = [] } = opts
    const decoded = binread(new BinaryReader(data, endian), new ObjectDefinition(...args), { ctx })

    return {
      pass: this.equals(decoded, expected, [this.utils.iterableEquality, this.utils.subsetEquality]),
      message: () => this.utils.printDiffOrStringify(expected, decoded, 'Expected', 'Received', this.expand ?? false),
    }
  },
  toBinReadWriteAs (input: TestInput, ObjectDefinition: any, opts: BinaryTestOptions = {}) {
    const data = toBytes(input)
    const { endian = BinaryCursorEndianness.BigEndian, ctx = {}, args = [] } = opts
    const decoded = binread(new BinaryReader(data, endian), new ObjectDefinition(...args), { ctx })

    return equalArrayBuffer(data, binwrite(decoded, { endian }))
  },
})

export {}
