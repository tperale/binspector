import { Bitfield, Relation, Choice, Count, Matrix, Peek, Offset, Endian, NullTerminatedString, TransformScale, TransformOffset, Transform, Until, EnsureSize, Uint8, Uint16, Ascii, Char, Utf8, Utf16, Utf32, Padding, Flatten } from '../decorators/index.ts'
import { ExecutionScope, PrimitiveSymbol, EOF } from '../types.ts'
import { binwrite } from '../writer.ts'
import { BinaryCursorEndianness } from '../cursor.ts'

describe('Binary Writter testing', () => {
  it('should output a buffer', () => {
    class Protocol {
      @Uint8
      x: number

      @Uint8
      y: number
    }

    expect([0x09, 0x20]).toBinReadWriteAs(Protocol)
  })
  it('should output content of nested js object', () => {
    class Coord {
      @Uint8
      x: number

      @Uint8
      y: number

      constructor (x: number, y: number) {
        this.x = x
        this.y = y
      }
    }

    class Protocol {
      @Relation(Coord)
      fst: Coord

      @Relation(Coord)
      snd: Coord

      constructor (fst: Coord, snd: Coord) {
        this.fst = fst
        this.snd = snd
      }
    }

    expect([0x01, 0x02, 0x03, 0x04]).toBinReadWriteAs(Protocol)
  })
  it('should read character', () => {
    class Protocol {
      @Ascii
      character: string
    }

    expect([0x41]).toBinReadWriteAs(Protocol)
  })
  it('should work with controller', () => {
    class Protocol {
      @Uint8
      size: number

      @Count('size')
      @Uint8
      buf: number[]
    }

    expect([0x02, 0x01, 0x02]).toBinReadWriteAs(Protocol)
  })
  it('should work with controller and subtype', () => {
    class Coord {
      @Uint8
      x: number

      @Uint8
      y: number
    }

    class Protocol {
      @Uint8
      size: number

      @Count('size')
      @Relation(Coord)
      buf: Coord[]
    }

    expect([0x02, 0x01, 0x02, 0x03, 0x04]).toBinReadWriteAs(Protocol)
  })
  it('should parse content as string', () => {
    class Protocol {
      @Uint8
      len: string

      @Count('len')
      @Ascii
      field: string

      @Count('len')
      @Char
      array: string[]
    }

    expect([0x03, 0x41, 0x42, 0x43, 0x41, 0x42, 0x43]).toBinReadWriteAs(Protocol)
  })
  it('should work with chained controller', () => {
    class Protocol {
      @Count(3)
      @Count(2)
      @Uint8
      buf: number[]
    }

    expect([0x01, 0x02, 0x03, 0x04, 0x05, 0x06]).toBinReadWriteAs(Protocol)
  })
  it('@Matrix: with chained relation', () => {
    class Coord {
      @Uint8
      x: number

      @Uint8
      y: number
    }

    class Protocol {
      @Matrix(2, 2)
      @Relation(Coord)
      buf: Coord[][]
    }

    expect([0x01, 0x02, 0x03, 0x04, 0x05, 0x06, 0x07, 0x08]).toBinReadWriteAs(Protocol)
  })
  it('@Matrix: with alignment', () => {
    class Protocol {
      @Matrix(3, 2, 4)
      @Uint8
      field: number[][]
    }

    expect([0x1, 0x2, 0x3, 0x0, 0x5, 0x6, 0x7, 0x0]).toBinReadWriteAs(Protocol)
  })
  it('@Matrix: with reference to other properties', () => {
    class Protocol {
      width = 3
      height = 2

      @Matrix('width', 'height', 4)
      @Uint8
      field: number[][]
    }

    expect([0x1, 0x2, 0x3, 0x0, 0x5, 0x6, 0x7, 0x0]).toBinReadWriteAs(Protocol)
  })
  it('@Matrix: with reference to other properties', () => {
    class Protocol {
      width = 3
      height = 2
      choice = 1

      @Matrix('width', 'height', 4)
      @Choice('choice', {
        1: PrimitiveSymbol.u8,
        2: PrimitiveSymbol.u16
      })
      field: number[][]
    }

    expect([0x1, 0x2, 0x3, 0x0, 0x5, 0x6, 0x7, 0x0]).toBinReadWriteAs(Protocol)
  })
  it('@Utf8: support encoding', () => {
    class Protocol {
      @Until(EOF)
      @Utf8
      field: string
    }

    expect([
      0x47, 0x72, 0xc3, 0xb6, 0xc3, 0x9f, 0x65
    ]).toBinReadWriteAs(Protocol)
  })
  it('@Utf16: support encoding w/ BigEndian', () => {
    class Protocol {
      @Endian(BinaryCursorEndianness.BigEndian)
      @Until(EOF)
      @Utf16
      field: string
    }

    expect([
      0x00, 0x47, 0x00, 0x72, 0x00, 0xf6, 0x00, 0xdf, 0x00, 0x65
    ]).toBinReadWriteAs(Protocol)
  })
  it('@Utf16: support encoding w/ overflow char', () => {
    class Protocol {
      @Endian(BinaryCursorEndianness.BigEndian)
      @Until(EOF)
      @Utf16
      field: string
    }

    expect([
      0x00, 0x48, 0x00, 0x65, 0x00, 0x6c, 0x00, 0x6c, 0x00, 0x6f, 0x00, 0x20, 0xd8, 0x3d, 0xde, 0x0a
    ]).toBinReadWriteAs(Protocol)
  })
  it('@Utf16: support encoding w/ overflow char & LittleEndian', () => {
    class Protocol {
      @Endian(BinaryCursorEndianness.LittleEndian)
      @Until(EOF)
      @Utf16
      field: string
    }

    expect([
      0x48, 0x00, 0x65, 0x00, 0x6c, 0x00, 0x6c, 0x00, 0x6f, 0x00, 0x20, 0x00, 0x3d, 0xd8, 0x0a, 0xde
    ]).toBinReadWriteAs(Protocol)
  })
  it('@Utf32: support encoding', () => {
    class Protocol {
      @Endian(BinaryCursorEndianness.BigEndian)
      @Until(EOF)
      @Utf32
      field: string
    }

    expect([
      0x00, 0x00, 0x00, 0x48, 0x00, 0x00, 0x00, 0x65, 0x00, 0x00, 0x00, 0x6c, 0x00, 0x00, 0x00, 0x6c, 0x00, 0x00, 0x00, 0x6f, 0x00, 0x00, 0x00, 0x20, 0x00, 0x01, 0xf6, 0x0a
    ]).toBinReadWriteAs(Protocol)
  })
  it('should work with null temrinated string', () => {
    class Protocol {
      @NullTerminatedString()
      buf: string[]
    }

    expect([0x68, 0x65, 0x6c, 0x6c, 0x6f, 0x00]).toBinReadWriteAs(Protocol)
  })
  it('should work with @NullTerminatedString and padding', () => {
    class Protocol {
      @Padding(4)
      @NullTerminatedString()
      buf: string[]
    }

    expect([0x68, 0x65, 0x6c, 0x6c, 0x6f, 0x00, 0x00, 0x00]).toBinReadWriteAs(Protocol)
  })
  it('should work with chained controller that parse strings', () => {
    class Protocol {
      @Count(2)
      @NullTerminatedString()
      buf: string[]
    }

    expect([0x68, 0x65, 0x6c, 0x6c, 0x6f, 0x00, 0x77, 0x6f, 0x72, 0x6c, 0x64, 0x00]).toBinReadWriteAs(Protocol)
  })
  it('should work with chained controller that parse strings with padding', () => {
    class ProtocolString {
      @Padding(4)
      @NullTerminatedString()
      str: string
    }

    class Protocol {
      @Count(2)
      @Flatten(ProtocolString, 'str')
      buf: string[]
    }

    expect([0x68, 0x65, 0x6c, 0x6c, 0x6f, 0x00, 0x00, 0x00, 0x77, 0x6f, 0x72, 0x6c, 0x64, 0x00, 0x00, 0x00]).toBinReadWriteAs(Protocol)
  })
})

describe('Writing binary with bitfields', () => {
  it('should work with bitfield', () => {
    class BitField {
      @Bitfield(1)
      field1: number

      @Bitfield(3)
      field2: number

      @Bitfield(4)
      field3: number
    }

    class Protocol {
      @Relation(BitField)
      bf: BitField
    }

    expect([0x11]).toBinReadWriteAs(Protocol)
  })
  it('should work with uncomplete bitfield', () => {
    class BitField {
      @Bitfield(2)
      field1: number

      @Bitfield(10)
      field2: number

      @Bitfield(3)
      field3: number
    }

    class Protocol {
      @Relation(BitField)
      bf: BitField

      @Uint8
      field: number
    }

    expect([0x30, 0x10, 0x05]).toBinReadWriteAs(Protocol)
  })
  it('should work with LittleEndian bitfield', () => {
    class BitField {
      @Bitfield(2)
      field1: number

      @Bitfield(10)
      field2: number

      @Bitfield(3)
      field3: number
    }

    class Protocol {
      @Relation(BitField)
      bf: BitField

      @Uint8
      field: number
    }

    expect([0x30, 0x40, 0x05]).toBinReadWriteAs(Protocol, { endian: BinaryCursorEndianness.LittleEndian })
  })
})

describe('Writing binary definition with PrePost decorators', () => {
  it('should offset the cursor to the mentionned address', () => {
    class Protocol {
      @Offset(2)
      @Uint8
      value: number
    }

    expect([0x00, 0x00, 0x03]).toBinReadWriteAs(Protocol)
  })

  it('should change the endianness and then set it back', () => {
    class Protocol {
      @Uint16
      value_1: number

      @Endian(BinaryCursorEndianness.LittleEndian)
      @Uint16
      value_2: number

      @Uint16
      value_3: number
    }

    expect([0x01, 0x02, 0x03, 0x04, 0x05, 0x06]).toBinReadWriteAs(Protocol)
  })

  it('should peek the cursor to the mentionned address', () => {
    class Protocol {
      @Peek(2)
      @Uint8
      value: number

      @Uint8
      first: number
    }

    expect([0x01, 0x00, 0x03]).toBinReadWriteAs(Protocol)
  })

  it('should move the cursor if the size is not met', () => {
    class Protocol {
      @EnsureSize(2)
      @Uint8
      value: number

      @Uint8
      value_2: number
    }

    expect([0x01, 0x00, 0x03]).toBinReadWriteAs(Protocol)
  })
})

describe('Writing binary definition with Transformer decorators', () => {
  it('should work with TransformScale decorator', () => {
    class Protocol {
      @TransformScale(2)
      @Uint8
      data: number
    }

    expect([0x02]).toBinReadWriteAs(Protocol)
  })
  it('should work with TransformScale & TransformOffset decorator', () => {
    class Protocol {
      @TransformOffset(-1)
      @TransformScale(2)
      @Uint8
      data: number

      @TransformScale(2)
      @TransformOffset(-1)
      @Uint8
      data2: number
    }

    expect([0x02, 0x01]).toBinReadWriteAs(Protocol)
  })
  it('should work with custom Transformer', () => {
    class Protocol {
      @Transform((value: number[]) => {
        const buf = new Uint8Array(value)
        return new TextDecoder().decode(buf)
      }, { scope: ExecutionScope.OnRead })
      @Transform((value: string) => {
        const buf = new TextEncoder().encode(value)
        return Array.from(buf)
      }, { scope: ExecutionScope.OnWrite })
      @Until(EOF)
      @Uint8
      decodedString: string
    }

    expect([84, 104, 105, 115, 32, 105, 115, 32, 97, 32, 115, 97, 109, 112, 108, 101, 32, 112, 97, 114, 97, 103, 114, 97, 112, 104, 46]).toBinReadWriteAs(Protocol)
  })
})

describe('Writing binary definition with Condition decorators', () => {
  it('should work with choice decorator', () => {
    class Protocol {
      @Uint8
      type: number

      @Choice(_ => _.type, {
        0x01: PrimitiveSymbol.u8,
        0x02: PrimitiveSymbol.u16,
        0x03: undefined,
      })
      payload: number
    }

    expect([0x02, 0x00, 0x03]).toBinReadWriteAs(Protocol)
  })
})

describe('Using binwrite without an instance of the definition', () => {
  it('should be equal arrays', () => {
    class Protocol {
      @Uint8
      x: number

      @Uint8
      y: number
    }

    const obj = {
      x: 1,
      y: 2,
    }

    expect(binwrite(obj, Protocol)).toBeEqualArrayBuffer(Uint8Array.from([1, 2]))
  })
})
