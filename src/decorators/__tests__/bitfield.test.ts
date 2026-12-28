import { Bitfield } from '../bitfield.ts'
import { BinaryReader } from '../../cursor.ts'
import { binread, BinaryCursorEndianness, Uint8 } from '../../index'
import { WrongBitfieldClassImplementation, BitfieldTooLargeError } from '../../error.ts'
import Meta from '../../metadatas.ts'
import { Relation } from '../primitive.ts'

describe('@Bitfield: 8-bits', () => {
  class IncompleteBitField {
    @Bitfield(4)
    field1: number

    @Bitfield(3)
    field2: number
  }

  class CompleteBitField {
    @Bitfield(2)
    field1: number = 1

    @Bitfield(6)
    field2: number
  }

  it('@Bitfield: incomplete uint8', () => {
    expect([0b10010001]).toBinReadAs(IncompleteBitField, { field1: 9, field2: 0 })
  })

  it('@Bitfield: complete uint8', () => {
    expect([0b00001001]).toBinReadAs(CompleteBitField, { field1: 0, field2: 9 })
  })

  it('@Bitfield: incomplete uint8 E2E', () => {
    expect([0b10010000]).toBinReadWriteAs(IncompleteBitField)
  })

  it('@Bitfield: complete uint8 E2E', () => {
    expect([0b00001001]).toBinReadWriteAs(CompleteBitField)
  })
})

describe('@Bitfield: 16-bits', () => {
  class IncompleteBitField {
    @Bitfield(7)
    flag1: number

    @Bitfield(7)
    flag2: number
  }

  class CompleteBitField {
    @Bitfield(8)
    flag1: number

    @Bitfield(8)
    flag2: number
  }

  it('@Bitfield: incomplete uint16 w/ BigEndian', () => {
    expect([0b00000010, 0b00001000]).toBinReadAs(IncompleteBitField, { flag1: 0b001, flag2: 0b010 })
  })
  it('@Bitfield: incomplete uint16 w/ LittleEndian', () => {
    expect([0b00001000, 0b00000010]).toBinReadAs(IncompleteBitField, { flag1: 0b0001, flag2: 0b0010 }, { endian: BinaryCursorEndianness.LittleEndian })
  })
  it('@Bitfield: complete uint16 w/ BigEndian', () => {
    expect([0b00000001, 0b00000010]).toBinReadAs(CompleteBitField, { flag1: 0b0001, flag2: 0b0010 })
  })
  it('@Bitfield: complete uint16 w/ LittleEndian', () => {
    expect([0b00000001, 0b00000010]).toBinReadAs(CompleteBitField, { flag1: 0b0010, flag2: 0b0001 }, { endian: BinaryCursorEndianness.LittleEndian })
  })

  it('@Bitfield: incomplete uint16 E2E w/ BigEndian', () => {
    expect([0b00000010, 0b00001000]).toBinReadWriteAs(IncompleteBitField)
  })
  it('@Bitfield: incomplete uint16 E2E w/ LittleEndian', () => {
    expect([0b00001000, 0b00000010]).toBinReadWriteAs(IncompleteBitField, { endian: BinaryCursorEndianness.LittleEndian })
  })
  it('@Bitfield: complete uint16 E2E w/ BigEndian', () => {
    expect([0b00000001, 0b00000010]).toBinReadWriteAs(CompleteBitField)
  })
  it('@Bitfield: complete uint16 E2E w/ LittleEndian', () => {
    expect([0b00000001, 0b00000010]).toBinReadWriteAs(CompleteBitField, { endian: BinaryCursorEndianness.LittleEndian })
  })
})

describe('@Bitfield: 24-bits', () => {
  class IncompleteBitField {
    @Bitfield(11)
    flag1: number

    @Bitfield(11)
    flag2: number
  }

  class CompleteBitField {
    @Bitfield(12)
    flag1: number

    @Bitfield(12)
    flag2: number
  }

  it('@Bitfield: incomplete uint24 w/ BigEndian', () => {
    expect([0x00, 0x20, 0x08]).toBinReadAs(IncompleteBitField, { flag1: 0x01, flag2: 0x02 })
  })
  it('@Bitfield: incomplete uint24 w/ LittleEndian', () => {
    expect([0x08, 0x20, 0x00]).toBinReadAs(IncompleteBitField, { flag1: 0x01, flag2: 0x02 }, { endian: BinaryCursorEndianness.LittleEndian })
  })
  it('@Bitfield: complete uint24 w/ BigEndian', () => {
    expect([0x00, 0x10, 0x02]).toBinReadAs(CompleteBitField, { flag1: 0x01, flag2: 0x02 })
  })
  it('@Bitfield: complete uint24 w/ LittleEndian', () => {
    expect([0x02, 0x10, 0x00]).toBinReadAs(CompleteBitField, { flag1: 0x01, flag2: 0x02 }, { endian: BinaryCursorEndianness.LittleEndian })
  })
  it('@Bitfield: incomplete uint24 E2E w/ BigEndian', () => {
    expect([0x00, 0x20, 0x08]).toBinReadWriteAs(IncompleteBitField)
  })
  it('@Bitfield: incomplete uint24 E2E w/ LittleEndian', () => {
    expect([0x08, 0x20, 0x00]).toBinReadWriteAs(IncompleteBitField, { endian: BinaryCursorEndianness.LittleEndian })
  })
  it('@Bitfield: complete uint24 E2E w/ BigEndian', () => {
    expect([0x00, 0x10, 0x02]).toBinReadWriteAs(CompleteBitField)
  })
  it('@Bitfield: complete uint24 E2E w/ LittleEndian', () => {
    expect([0x02, 0x10, 0x00]).toBinReadWriteAs(CompleteBitField, { endian: BinaryCursorEndianness.LittleEndian })
  })
})

describe('@Bitfield: 32-bits', () => {
  class IncompleteBitField {
    @Bitfield(15)
    flag1: number

    @Bitfield(15)
    flag2: number
  }

  class CompleteBitField {
    @Bitfield(16)
    flag1: number

    @Bitfield(8)
    flag2: number

    @Bitfield(8)
    flag3: number
  }

  it('@Bitfield: incomplete uint32 w/ BigEndian', () => {
    expect([0x00, 0x02, 0x00, 0x08]).toBinReadAs(IncompleteBitField, { flag1: 0x01, flag2: 0x02 })
  })
  it('@Bitfield: incomplete uint32 w/ LittleEndian', () => {
    expect([0x08, 0x00, 0x02, 0x00]).toBinReadAs(IncompleteBitField, { flag1: 0x01, flag2: 0x02 }, { endian: BinaryCursorEndianness.LittleEndian })
  })
  it('@Bitfield: complete uint32 w/ BigEndian', () => {
    expect([0x00, 0x01, 0x02, 0x03]).toBinReadAs(CompleteBitField, { flag1: 0x01, flag2: 0x02, flag3: 0x03 })
  })
  it('@Bitfield: complete uint32 w/ LittleEndian', () => {
    expect([0x03, 0x02, 0x01, 0x00]).toBinReadAs(CompleteBitField, { flag1: 0x01, flag2: 0x02, flag3: 0x03 }, { endian: BinaryCursorEndianness.LittleEndian })
  })
  it('@Bitfield: incomplete uint32 E2E w/ BigEndian', () => {
    expect([0x00, 0x02, 0x00, 0x08]).toBinReadWriteAs(IncompleteBitField)
  })
  it('@Bitfield: incomplete uint32 E2E w/ LittleEndian', () => {
    expect([0x08, 0x00, 0x02, 0x00]).toBinReadWriteAs(IncompleteBitField, { endian: BinaryCursorEndianness.LittleEndian })
  })
  it('@Bitfield: complete uint32 E2E w/ BigEndian', () => {
    expect([0x00, 0x01, 0x02, 0x03]).toBinReadWriteAs(CompleteBitField)
  })
  it('@Bitfield: complete uint32 E2E w/ LittleEndian', () => {
    expect([0x03, 0x02, 0x01, 0x00]).toBinReadWriteAs(CompleteBitField, { endian: BinaryCursorEndianness.LittleEndian })
  })
})

describe('@Bitfield: errors', () => {
  it('@Bitfield: can\'t be defined in the same class as a @Relation', () => {
    expect(() => {
      class TestBitField {
        @Relation(Number)
        field1: number = 1

        @Bitfield(6)
        field2: number
      }
    }).toThrow(WrongBitfieldClassImplementation)
  })
  it('@Bitfield: A @Relation can\'t exist along a @Bitfield', () => {
    expect(() => {
      class TestBitField {
        @Relation(Number)
        @Bitfield(6)
        field1: number = 1
      }
    }).toThrow(WrongBitfieldClassImplementation)
  })
  it('@Bitfield: The decorated property can\'t exist along a @Relation', () => {
    expect(() => {
      class TestBitField {
        @Bitfield(6)
        @Relation(Number)
        field1: number = 1
      }
    }).toThrow(WrongBitfieldClassImplementation)
  })
  it('@Bitfield: bitfield longer than 32-bits are not supported', () => {
    class TestBitField {
      @Bitfield(33)
      field1: number = 1
    }

    expect(() => binread(new Uint8Array([1, 2, 3, 4, 5]), TestBitField)).toThrow(BitfieldTooLargeError)
  })
})

describe('@Bitfield: with @Relation', () => {
  it('should create a single relation', () => {
    class BitField {
      @Bitfield(1)
      field1: number

      @Bitfield(3)
      field2: number

      @Bitfield(4)
      field3: number
    }

    class Header {
      @Relation(BitField)
      bf: BitField
    }

    expect([0x11]).toBinReadAs(Header, {
      bf: {
        field1: 0,
        field2: 1,
        field3: 1,
      },
    })
  })
  it('should work with multiple relations', () => {
    class BitField {
      @Bitfield(2)
      field1: number

      @Bitfield(10)
      field2: number

      @Bitfield(3)
      field3: number
    }

    class Header {
      @Relation(BitField)
      bf: BitField

      @Uint8
      field: number
    }

    expect([0x30, 0x01, 0x05]).toBinReadAs(Header, {
      bf: {
        field1: 0,
        field2: 0b1100000000,
        field3: 0,
      },
      field: 5,
    })
  })
})
